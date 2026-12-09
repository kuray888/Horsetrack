import { undoableRemoval, withoutPending } from "@/lib/undo/undoableRemoval";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useMemo, type ReactNode } from "react";
import { readJsonChecked, removeJson, writeJson } from "@/lib/localStore";
import { usePersist } from "@/lib/usePersist";
import { mergeRemote, unsyncedLocalIds } from "@/lib/mergeRemote";
import { isHorseOnServer, noteRemoteSnapshot, syncGuard } from "@/lib/remoteIndex";
import { pendingIdsFor } from "@/lib/syncQueue";
import { pushTrainingSession, deleteTrainingSessionRemote, pushSessionRide } from "@/lib/cloudSync";
import type { ActivityType } from "@/agenda/store";
import type { SessionRide } from "@/rides/types";
import { mergeActivityType } from "@/agenda/activityKinds";
import { columnCaughtUp, columnState } from "@/lib/schemaGaps";
import { keepLocalRide, reviveRide } from "@/rides/rideSync";
import { useHorses } from "@/horses/store";
import { recordPositiveMoment } from "@/lib/reviewPrompt";
import { track } from "@/lib/analytics";
import { sessionCreatedProps, type SessionCreateMeta } from "./sessionAnalytics";
import { revokeLinksForSessions } from "@/rides/publicLink";

/**
 * Séances d'entraînement planifiées manuellement par le cavalier — remplace
 * le cursus généré par IA (retiré du produit). Même pattern de persistance
 * locale + sync cloud best-effort que agenda/store.tsx, mais séparé de ce
 * fichier : une séance planifiée a un cycle de vie distinct (édition possible,
 * pas seulement création/suppression comme Appointment/JournalEntry).
 */

export type SessionIntensity = "low" | "medium" | "high";

export type TrainingSession = {
  id: string;
  /** Cheval auquel cette séance est rattachée — mêmes règles que
   * Appointment.horseId (pilote le partage, cf. RLS can_access_horse). */
  horseId: string | null;
  activityType: ActivityType;
  /** Libellé libre quand aucune des 5 disciplines existantes ne convient (cf.
   * sélection "Autre" dans planning.tsx) — `activityType` garde une valeur
   * technique valide de l'union existante (jamais étendue) pour les stats/le
   * filtrage ; l'affichage préfère ce libellé quand il est renseigné (cf.
   * SessionCard.tsx). Colonne `customActivityLabel` dédiée côté Supabase
   * (text, nullable), synchronisée dans lib/cloudSync.ts. */
  customActivityLabel: string | null;
  date: Date;
  time: string;
  durationMinutes: number | null;
  intensity: SessionIntensity | null;
  notes: string;
  /** Coché une fois la séance faite — suivi simple, sans lien avec un
   * quelconque système de badges/XP (retiré avec l'IA). */
  completed: boolean;
  /** Parcours d'une séance enregistrée en direct (cf. rides/). `undefined` :
   * inconnu (ancienne version, ou table serveur pas encore créée) — la fusion
   * garde alors le parcours local ; `null` : aucun parcours. Synchronisé dans
   * une table à part (cf. lib/cloudSync.ts pushSessionRide). */
  ride?: SessionRide | null;
  /** Auteur (cf. lib/permissions.ts Author) : undefined tant que la ligne
   * créée sur cet appareil n'a pas été relue du serveur. */
  createdByUserId?: string | null;
  /** Cavalier attribué (cf. planning/riders.ts) : un compte de l'équipe, ou
   * un simple nom. undefined = inconnu (base pas encore migrée). */
  riderUserId?: string | null;
  riderName?: string | null;
  /** Qui a coché « C'est fait », et quand — posés par la base, lus seulement. */
  doneByUserId?: string | null;
  doneAt?: Date | null;
  /** Ressenti noté en cochant : "GOOD" / "OK" / "HARD". */
  feeling?: SessionFeeling | null;
  /** Occurrence d'un créneau récurrent (cf. planning/slots.ts). */
  slotId?: string | null;
  /** Occurrence annulée : la ligne reste pour que le créneau ne la recrée pas. */
  cancelledAt?: Date | null;
};

export type SessionFeeling = "GOOD" | "OK" | "HARD";

export type NewTrainingSession = Omit<
  TrainingSession,
  "id" | "horseId" | "completed" | "ride" | "createdByUserId" | "doneByUserId" | "doneAt"
>;

export type SaveRideInput = {
  sessionId: string | null;
  horseId: string;
  activityType: ActivityType;
  customActivityLabel: string | null;
  notes: string;
  ride: SessionRide;
};

const SESSIONS_KEY = "training_sessions_v1";



function generateId(): string {
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

type SessionsContextValue = {
  sessions: TrainingSession[];
  /** `horseId` optionnel : sinon, rattaché au cheval globalement sélectionné
   * — même mécanisme que `addAppointment`/`addJournalEntry` (cf.
   * agenda/store.tsx), pour qu'un écran filtré sur un cheval précis (vue
   * « Tous les chevaux » du Planning) puisse créer là où il affiche.
   *
   * `completed` optionnel, faux par défaut (comportement d'origine) : une
   * séance saisie après coup est déjà faite, la cocher ensuite serait un
   * deuxième geste pour rien (cf. le choix « Déjà faite » du formulaire de
   * Planning). Même champ que `toggleCompleted`, aucun nouveau modèle. */
  /** Renvoie l'identifiant de la séance créée. */
  /** `meta` : d'où vient la séance, et sa place dans une saisie répétée
   * (propriétés de `session_created`, cf. sessions/sessionAnalytics.ts). */
  addSession: (session: NewTrainingSession & { horseId?: string | null; completed?: boolean }, meta: SessionCreateMeta) => string;
  updateSession: (session: TrainingSession) => void;
  /** Enregistre une séance faite en direct : complète la séance prévue
   * `sessionId` (cochée, durée réelle, parcours) ou en crée une, déjà faite.
   * Renvoie l'id de la séance. */
  saveRide: (input: SaveRideInput) => string;
  deleteSession: (sessionId: string) => void;
  /** Suppression annulable (toast « Annuler ») : la séance quitte l'écran tout
   * de suite, le serveur n'est touché qu'au `commit`. `undo` la remet telle
   * quelle. Null si la séance n'existe pas. */
  removeSessionUndoable: (sessionId: string) => { commit: () => void; undo: () => void } | null;
  toggleCompleted: (sessionId: string) => void;
  /** Prochaine(s) séance(s) à venir pour le cheval sélectionné, triées par
   * date/heure — utilisé par Today pour la carte "prochaine séance". */
  upcomingForSelectedHorse: TrainingSession[];
  hydrateFromCloud: (sessions: TrainingSession[]) => void;
  /** Fusionne une relecture du serveur sans écraser les saisies locales pas
   * encore envoyées (cf. lib/mergeRemote.ts, lib/cloudRefresh.ts). */
  mergeFromCloud: (sessions: TrainingSession[], pullStartedAt: number) => void;
  /** Efface les séances locales (changement/déconnexion de compte sur cet
   * appareil, cf. (auth)/login.tsx, (onboarding)/account.tsx). */
  clearAll: () => Promise<void>;
  /** Cf. `saveFailed` d'agenda/store.tsx. */
  saveFailed: boolean;
  /** Purge locale des séances d'UN cheval supprimé (cf. agenda/store.tsx
   * removeHorseData, même besoin — cascade Postgres déjà fait côté serveur). */
  removeHorseData: (horseId: string) => void;
  loading: boolean;
};

const SessionsContext = createContext<SessionsContextValue | null>(null);

export function SessionsProvider({ children }: { children: ReactNode }) {
  const { horses, selectedHorse, loading: horsesLoading } = useHorses();
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** Cf. `loadFailed` d'agenda/store.tsx : une lecture ratée coupe les
   * écritures, sans quoi l'état vide écraserait le fichier illisible. */
  const [loadFailed, setLoadFailed] = useState(false);
  // Fusion d'une relecture du serveur seulement une fois la lecture locale
  // terminée et réussie (cf. mergeFromCloud).
  const syncReadyRef = useRef(false);
  useEffect(() => {
    syncReadyRef.current = loaded && !loadFailed;
  }, [loaded, loadFailed]);
  /** Cf. `saveFailed` d'agenda/store.tsx : même rôle, même raison. */
  const [saveFailed, setSaveFailed] = useState(false);
  // Liste courante, lue par mergeFromCloud pour renvoyer ce que le serveur
  // n'a jamais reçu (cf. unsyncedLocalIds).
  const sessionsRef = useRef<TrainingSession[]>([]);
  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  useEffect(() => {
    (async () => {
      try {
        // Fichier JSON, avec recopie de l'ancienne valeur SecureStore à la
        // première lecture (cf. lib/localStore.ts).
        const { ok, value: parsed } = await readJsonChecked<TrainingSession[] | null>(SESSIONS_KEY, null);
        if (!ok) {
          setLoadFailed(true);
          console.warn("[sessions] lecture ratée : écritures désactivées pour protéger le fichier existant");
        }
        if (parsed) {
          setSessions(
            parsed.map((s) => ({
              ...s,
              date: new Date(s.date),
              customActivityLabel: s.customActivityLabel ?? null,
              ride: reviveRide(s.ride),
            }))
          );
        }
      } catch (e) {
        console.warn("[sessions] lecture du stockage local échouée", e);
        setLoadFailed(true);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Rattache au cheval sélectionné/primaire les séances créées avant que le
  // cheval choisi au moment de la création ait été déterminé — même filet de
  // sécurité que agenda/store.tsx pour Appointment/JournalEntry.
  useEffect(() => {
    if (!loaded || horsesLoading) return;
    const fallbackHorseId = selectedHorse?.id ?? horses.find((h) => h.isPrimary)?.id ?? horses[0]?.id ?? null;
    if (!fallbackHorseId) return;
    // Migration ponctuelle et idempotente (no-op si déjà à jour), pas une
    // synchronisation dérivée de props à chaque rendu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSessions((list) =>
      list.every((s) => s.horseId) ? list : list.map((s) => (s.horseId ? s : { ...s, horseId: fallbackHorseId }))
    );
  }, [loaded, horsesLoading, horses, selectedHorse]);

  // Pas de réécriture de l'état tout juste lu (cf. lib/persistDecision.ts).
  usePersist(SESSIONS_KEY, sessions, loaded && !loadFailed, useCallback((ok: boolean) => setSaveFailed(!ok), []));

  const addSession = useCallback(
    (session: NewTrainingSession & { horseId?: string | null; completed?: boolean }, meta: SessionCreateMeta) => {
      const { horseId: explicitHorseId, completed, ...rest } = session;
      const next: TrainingSession = {
        ...rest,
        id: generateId(),
        horseId: explicitHorseId !== undefined ? explicitHorseId : (selectedHorse?.id ?? null),
        completed: completed ?? false,
      };
      setSessions((list) => [...list, next]);
      pushTrainingSession(next).catch(() => {});
      track("session_created", sessionCreatedProps(next, meta));
      return next.id;
    },
    [selectedHorse]
  );

  /** Remplace la séance, ou l'ajoute si elle n'existe pas encore : une
   * occurrence de créneau s'écrit à la première action, avec son
   * identifiant déterministe (cf. planning/slots.ts). */
  const updateSession = useCallback((session: TrainingSession) => {
    setSessions((list) =>
      list.some((s) => s.id === session.id) ? list.map((s) => (s.id === session.id ? session : s)) : [...list, session]
    );
    pushTrainingSession(session).catch(() => {});
  }, []);

  const saveRide = useCallback((input: SaveRideInput): string => {
    const { ride } = input;
    const durationMinutes = Math.max(1, Math.round(ride.durationSeconds / 60));
    const p = (n: number) => String(n).padStart(2, "0");
    const time = `${p(ride.startedAt.getHours())}:${p(ride.startedAt.getMinutes())}`;
    const day = new Date(ride.startedAt.getFullYear(), ride.startedAt.getMonth(), ride.startedAt.getDate());
    const existing = input.sessionId ? sessionsRef.current.find((s) => s.id === input.sessionId) : undefined;
    const next: TrainingSession = existing
      ? {
          ...existing,
          activityType: input.activityType,
          customActivityLabel: input.customActivityLabel,
          // Heure réelle de départ : la séance a eu lieu maintenant, pas à
          // l'heure prévue. La date reste celle prévue si on la fait le jour même.
          time,
          durationMinutes,
          notes: input.notes.trim() ? input.notes : existing.notes,
          completed: true,
          ride,
        }
      : {
          id: generateId(),
          horseId: input.horseId,
          activityType: input.activityType,
          customActivityLabel: input.customActivityLabel,
          date: day,
          time,
          durationMinutes,
          intensity: null,
          notes: input.notes,
          completed: true,
          ride,
        };
    setSessions((list) => (existing ? list.map((s) => (s.id === next.id ? next : s)) : [...list, next]));
    // La séance d'abord : le parcours la référence côté serveur.
    pushTrainingSession(next)
      .catch(() => {})
      .finally(() => {
        if (next.horseId) pushSessionRide(next.id, next.horseId, ride).catch(() => {});
      });
    if (!existing) track("session_created", sessionCreatedProps(next, { source: "ride" }));
    if (!existing?.completed) {
      recordPositiveMoment("session_done");
      track("session_completed", { activity: next.activityType });
    }
    track("ride_saved", {
      gps: ride.gps,
      minutes: durationMinutes,
      km: Math.round(ride.distanceMeters / 100) / 10,
      planned: !!existing,
    });
    return next.id;
  }, []);

  const deleteSession = useCallback((sessionId: string) => {
    setSessions((list) => list.filter((s) => s.id !== sessionId));
    deleteTrainingSessionRemote(sessionId).catch(() => {});
    revokeLinksForSessions([sessionId]).catch(() => {});
  }, []);

  // Séances retirées de l'écran dont la suppression attend encore son
  // « Annuler » : une relecture du serveur pendant ces secondes ne doit pas
  // les faire réapparaître (cf. mergeFromCloud).
  const pendingRemovalRef = useRef(new Set<string>());
  const removeSessionUndoable = useCallback(
    (sessionId: string) =>
      undoableRemoval<TrainingSession>({
        find: (id) => sessionsRef.current.find((s) => s.id === id),
        setList: setSessions,
        commitRemote: (s) => {
          deleteTrainingSessionRemote(s.id).catch(() => {});
          revokeLinksForSessions([s.id]).catch(() => {});
        },
        pending: pendingRemovalRef.current,
      })(sessionId),
    []
  );

  const toggleCompleted = useCallback(
    (sessionId: string) => {
      const target = sessions.find((s) => s.id === sessionId);
      if (!target) return;
      const next = { ...target, completed: !target.completed };
      setSessions((list) => list.map((s) => (s.id === sessionId ? next : s)));
      pushTrainingSession(next).catch(() => {});
      // Séance cochée : le moment le plus satisfaisant de l'app (cf. demande
      // d'avis, lib/reviewPrompt.ts).
      if (next.completed) {
        recordPositiveMoment("session_done");
        track("session_completed", { activity: next.activityType });
      }
    },
    [sessions]
  );

  const hydrateFromCloud = useCallback((remote: TrainingSession[]) => {
    setSessions(remote);
    writeJson(SESSIONS_KEY, remote).then((ok) => setSaveFailed(!ok));
  }, []);

  const mergeFromCloud = useCallback((remote: TrainingSession[], pullStartedAt: number) => {
    if (!syncReadyRef.current) return;
    const guard = syncGuard("training_sessions", pullStartedAt, pendingIdsFor("training_sessions"));
    // Séances jamais arrivées sur le serveur (refus définitif, ex. cheval pas
    // encore créé côté serveur) : renvoyées à chaque relecture, sans quoi
    // elles n'existaient que sur ce téléphone (cf. unsyncedLocalIds).
    const unsynced = new Set(unsyncedLocalIds(sessionsRef.current, remote, guard, (s) => isHorseOnServer(s.horseId)));
    // Type précis (TREC, travail à pied…) que le serveur n'a pas pu garder,
    // colonne absente ou tout juste créée : cf. agenda/activityKinds.ts
    // mergeActivityType et lib/schemaGaps.ts.
    const kindState = columnState("training_sessions", "activityKind");
    // Persisté par l'effet d'écriture qui suit chaque changement de `sessions`.
    // Parcours inconnu du serveur (`undefined` : table pas encore créée ou
    // relecture ratée) : le parcours local est gardé, pas effacé.
    const preserve = (l: TrainingSession, r: TrainingSession) =>
      keepLocalRide(l, { ...r, activityType: mergeActivityType(l.activityType, r.activityType, kindState).type });
    const hidden = pendingRemovalRef.current;
    setSessions((list) => withoutPending(mergeRemote(list, remote, guard, preserve).items, hidden));
    noteRemoteSnapshot("training_sessions", remote.map((s) => s.id), pullStartedAt);
    const remoteById = new Map(remote.map((r) => [r.id, r]));
    for (const session of sessionsRef.current) {
      if (unsynced.has(session.id)) pushTrainingSession(session).catch(() => {});
      const fromServer = remoteById.get(session.id);
      if (!fromServer) continue;
      // Parcours enregistré ici mais absent du serveur (envoi raté, ou table
      // créée depuis) : renvoyé, comme une séance jamais arrivée.
      if (session.ride && session.horseId && fromServer.ride === null) {
        pushSessionRide(session.id, session.horseId, session.ride).catch(() => {});
      }
      // Version du serveur, avec le type précis local : c'est elle qui est
      // gardée par la fusion ci-dessus.
      if (
        !unsynced.has(session.id) &&
        !guard.isProtected(session.id) &&
        mergeActivityType(session.activityType, fromServer.activityType, kindState).resend
      ) {
        pushTrainingSession({ ...fromServer, activityType: session.activityType }).catch(() => {});
      }
    }
    if (kindState === "catching_up") columnCaughtUp("training_sessions", "activityKind");
  }, []);

  const removeHorseData = useCallback((horseId: string) => {
    revokeLinksForSessions(sessionsRef.current.filter((s) => s.horseId === horseId).map((s) => s.id)).catch(() => {});
    setSessions((list) => list.filter((s) => s.horseId !== horseId));
  }, []);

  const clearAll = useCallback(async () => {
    // Best-effort : cf. audit crash stockage Apple Sign In du 2026-09-09 —
    // ce delete tourne dans le Promise.all de (auth)/login.tsx.afterSuccessfulAuth,
    // un rejet non catché ici plantait tout le groupe.
    await removeJson(SESSIONS_KEY);
    setSessions([]);
  }, []);

  const upcomingForSelectedHorse = useMemo(() => {
    if (!selectedHorse) return [];
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return sessions
      .filter((s) => s.horseId === selectedHorse.id && !s.completed && s.date >= todayStart)
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [sessions, selectedHorse]);

  const value = useMemo<SessionsContextValue>(
    () => ({
      sessions,
      addSession,
      updateSession,
      saveRide,
      deleteSession,
      removeSessionUndoable,
      toggleCompleted,
      upcomingForSelectedHorse,
      hydrateFromCloud,
      mergeFromCloud,
      clearAll,
      removeHorseData,
      saveFailed,
      loading: !loaded,
    }),
    [
      sessions,
      addSession,
      updateSession,
      saveRide,
      deleteSession,
      removeSessionUndoable,
      toggleCompleted,
      upcomingForSelectedHorse,
      hydrateFromCloud,
      mergeFromCloud,
      clearAll,
      removeHorseData,
      saveFailed,
      loaded,
    ]
  );

  return <SessionsContext.Provider value={value}>{children}</SessionsContext.Provider>;
}

export function useSessions() {
  const ctx = useContext(SessionsContext);
  if (!ctx) throw new Error("useSessions doit être utilisé dans <SessionsProvider>");
  return ctx;
}
