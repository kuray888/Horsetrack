import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { readJsonChecked, removeJson, writeJson } from "@/lib/localStore";
import { supabase } from "@/lib/supabase";
import { settleRemoteWrite } from "@/lib/cloudSync";
import { isHorseOnServer, noteRemoteSnapshot, syncGuard, withWriteTracking } from "@/lib/remoteIndex";
import { mergeRemote, unsyncedLocalIds } from "@/lib/mergeRemote";
import { pendingIdsFor } from "@/lib/syncQueue";
import { parseServerDateOrNull } from "@/lib/serverDate";
import type { RiderGoal } from "@/onboarding/store";

/**
 * Objectifs du cavalier — éventuellement liés à un cheval précis (ex: "Réussir
 * le concours de printemps avec Tornado"), distincts de `RiderProfile.primaryGoal`
 * (l'objectif global unique qui oriente le programme). Persistés localement et
 * synchronisés vers la table `goals` (déjà définie côté Prisma/Supabase, RLS
 * supposée alignée sur le même modèle que horses/rider_profiles) en best-effort,
 * comme l'écurie et le profil cavalier (cf. lib/cloudSync.ts) : un échec réseau
 * ne doit jamais bloquer l'ajout/la modification d'un objectif, seulement
 * retarder sa sauvegarde distante.
 */

const STORAGE_KEY = "goals_v1";

export type Goal = {
  id: string;
  title: string;
  type: RiderGoal | null;
  /** Libellé libre saisi par l'utilisateur quand `type` ne couvre pas son
   * besoin (cf. sélection "Autre" dans goal-modal.tsx) — null sinon, et
   * toujours null quand `type` porte une valeur de l'enum RiderGoal (les deux
   * ne sont jamais renseignés en même temps, cf. submit() dans goal-modal.tsx).
   * Colonne `customType` dédiée côté Supabase (text, nullable, cf.
   * schema.prisma) — `type` reste l'enum Postgres existant pour les objectifs
   * standards, jamais remplacé par du texte libre (cf. audit du 2026-09-05). */
  customType: string | null;
  targetDate: Date | null;
  /** Cheval concerné, ou null si l'objectif ne vise pas un cheval en particulier. */
  horseId: string | null;
};

export type NewGoal = Omit<Goal, "id">;

function generateId(): string {
  return `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function reviveGoals(goals: Goal[]): Goal[] {
  return goals.map((g) => ({
    ...g,
    targetDate: g.targetDate ? new Date(g.targetDate) : null,
    // Objectifs sauvegardés avant l'introduction du type personnalisé (cf.
    // même souci déjà rencontré sur Horse.restDayActivities) — combler plutôt
    // que laisser `undefined`.
    customType: g.customType ?? null,
  }));
}

async function getOwnerProfileId(): Promise<string | null> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return null;
  const { data: profile } = await supabase.from("rider_profiles").select("id").eq("userId", userId).maybeSingle();
  return profile?.id ?? null;
}

/** Best-effort : silencieux en cas d'échec réseau OU si la RLS de la table
 * `goals` n'est pas (encore) alignée — l'objectif reste fonctionnel en local
 * dans les deux cas, seule la synchronisation cloud est concernée. */
function pushGoal(goal: Goal): Promise<void> {
  return withWriteTracking("goals", goal.id, (stamp) => pushGoalImpl(goal, stamp));
}

async function pushGoalImpl(goal: Goal, stamp?: number): Promise<void> {
  const riderId = await getOwnerProfileId();
  if (!riderId) return;
  const row = {
    id: goal.id,
    riderId,
    horseId: goal.horseId,
    title: goal.title,
    type: goal.type,
    customType: goal.customType,
    targetDate: goal.targetDate?.toISOString() ?? null,
    updatedAt: new Date().toISOString(),
  };
  const { error } = await supabase.from("goals").upsert(row);
  // File de reprise commune (cf. lib/cloudSync.ts) : un objectif créé hors
  // ligne partait jusqu'ici pour de bon uniquement en local.
  await settleRemoteWrite("pushGoal", "goals", goal.id, error, row, stamp);
}

function deleteGoalRemote(id: string): Promise<void> {
  return withWriteTracking("goals", id, (stamp) => deleteGoalRemoteImpl(id, stamp), "delete");
}

async function deleteGoalRemoteImpl(id: string, stamp?: number): Promise<void> {
  const { error } = await supabase.from("goals").delete().eq("id", id);
  await settleRemoteWrite("deleteGoalRemote", "goals", id, error, undefined, stamp);
}

/** Exporté pour (auth)/login.tsx : un changement de compte sur cet appareil
 * vide les objectifs locaux (cf. clearAll) avant de relire le cloud — sans un
 * appel explicite et attendu ici, on ne pourrait compter QUE sur le
 * `syncFromCloud` interne déclenché par SIGNED_IN ci-dessous, qui course
 * potentiellement avec ce vidage (l'aller-retour réseau peut résoudre avant
 * OU après `clearAll`, selon le timing). Retourne `null` (jamais `[]`) sur
 * échec réseau/auth — cf. audit du 2026-09-09 : l'appelant ne doit jamais
 * confondre "aucun objectif" avec "on n'a pas pu vérifier". */
export async function pullAllGoals(): Promise<Goal[] | null> {
  return fetchCloudGoals();
}

async function fetchCloudGoals(): Promise<Goal[] | null> {
  const riderId = await getOwnerProfileId();
  if (!riderId) return null;
  const { data, error } = await supabase.from("goals").select("*").eq("riderId", riderId);
  if (error || !data) return null;
  return data.map((g) => ({
    id: g.id,
    title: g.title,
    type: g.type,
    customType: g.customType ?? null,
    // Colonne timestamp sans fuseau : lue en UTC (cf. lib/serverDate.ts).
    targetDate: parseServerDateOrNull(g.targetDate),
    horseId: g.horseId,
  }));
}

type GoalsContextValue = {
  loading: boolean;
  goals: Goal[];
  addGoal: (goal: NewGoal) => void;
  updateGoal: (id: string, goal: NewGoal) => void;
  deleteGoal: (id: string) => void;
  /** Efface les objectifs locaux (cf. changement de compte sur cet appareil
   * dans login.tsx/(onboarding)/account.tsx, suppression de compte dans Profil). */
  clearAll: () => Promise<void>;
  /** Restaure les objectifs depuis le cloud (cf. (auth)/login.tsx) — remplace
   * entièrement l'état local, jamais un merge (même logique que horses/store.tsx). */
  hydrateFromCloud: (goals: Goal[]) => void;
  /** Fusionne une relecture du serveur sans écraser les saisies locales pas
   * encore envoyées (cf. lib/mergeRemote.ts, lib/cloudRefresh.ts). */
  mergeFromCloud: (goals: Goal[], pullStartedAt: number) => void;
};

const GoalsContext = createContext<GoalsContextValue | null>(null);

export function GoalsProvider({ children }: { children: ReactNode }) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  // Liste courante, lue par mergeFromCloud (cf. unsyncedLocalIds).
  const goalsRef = useRef<Goal[]>([]);
  useEffect(() => {
    goalsRef.current = goals;
  }, [goals]);

  // Lecture du fichier local ratée : on n'écrit rien tant que ce n'est pas
  // relu, sinon un objectif ajouté effacerait tous les autres.
  const readFailed = useRef(false);
  const persist = useCallback((next: Goal[]) => {
    if (readFailed.current) return;
    writeJson(STORAGE_KEY, next);
  }, []);

  // Charge le cache local — la restauration cloud n'est plus déclenchée ici :
  // (auth)/login.tsx appelle déjà pullAllGoals()+hydrateFromCloud() de façon
  // explicite à la connexion, seul endroit où une vraie synchro cloud a lieu
  // (même architecture que horses/sessions/weight/rider). Ce store relançait
  // en plus son propre fetch au montage ET à chaque SIGNED_IN — 3 lectures
  // concurrentes de la même donnée à chaque connexion pour rien (cf. audit du
  // 2026-09-09), le seul store à le faire.
  useEffect(() => {
    readJsonChecked<Goal[]>(STORAGE_KEY, [])
      .then(({ ok, value: raw }) => {
        if (!ok) readFailed.current = true;
        setGoals(reviveGoals(raw));
      })
      .catch((e) => console.warn("[goals] lecture du stockage local échouée, objectifs par défaut", e))
      .finally(() => setLoading(false));
  }, []);

  const addGoal = useCallback(
    (goal: NewGoal) => {
      const next: Goal = { ...goal, id: generateId() };
      setGoals((prev) => {
        const updated = [...prev, next];
        persist(updated);
        return updated;
      });
      pushGoal(next).catch(() => {});
    },
    [persist]
  );

  const updateGoal = useCallback(
    (id: string, goal: NewGoal) => {
      const next: Goal = { ...goal, id };
      setGoals((prev) => {
        const updated = prev.map((g) => (g.id === id ? next : g));
        persist(updated);
        return updated;
      });
      pushGoal(next).catch(() => {});
    },
    [persist]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      setGoals((prev) => {
        const updated = prev.filter((g) => g.id !== id);
        persist(updated);
        return updated;
      });
      deleteGoalRemote(id).catch(() => {});
    },
    [persist]
  );

  const clearAll = useCallback(async () => {
    // Best-effort : cf. audit crash stockage Apple Sign In du 2026-09-09 —
    // ce delete tourne dans le Promise.all de
    // (auth)/login.tsx.afterSuccessfulAuth, un rejet non catché ici plantait
    // tout le groupe.
    await removeJson(STORAGE_KEY);
    setGoals([]);
  }, []);

  const hydrateFromCloud = useCallback(
    (next: Goal[]) => {
      setGoals(next);
      persist(next);
    },
    [persist]
  );

  const mergeFromCloud = useCallback(
    (remote: Goal[], pullStartedAt: number) => {
      const guard = syncGuard("goals", pullStartedAt, pendingIdsFor("goals"));
      // Objectifs jamais arrivés sur le serveur (refus définitif) : renvoyés.
      for (const id of unsyncedLocalIds(goalsRef.current, remote, guard, (g) => !g.horseId || isHorseOnServer(g.horseId))) {
        const goal = goalsRef.current.find((g) => g.id === id);
        if (goal) pushGoal(goal).catch(() => {});
      }
      setGoals((list) => {
        const result = mergeRemote(list, remote, guard);
        // Ce store persiste explicitement (pas d'effet d'écriture).
        if (result.changed) persist(result.items);
        return result.items;
      });
      noteRemoteSnapshot("goals", remote.map((g) => g.id), pullStartedAt);
    },
    [persist]
  );

  const value = useMemo<GoalsContextValue>(
    () => ({ loading, goals, addGoal, updateGoal, deleteGoal, clearAll, hydrateFromCloud, mergeFromCloud }),
    [loading, goals, addGoal, updateGoal, deleteGoal, clearAll, hydrateFromCloud, mergeFromCloud]
  );

  return <GoalsContext.Provider value={value}>{children}</GoalsContext.Provider>;
}

export function useGoals() {
  const ctx = useContext(GoalsContext);
  if (!ctx) throw new Error("useGoals doit être utilisé dans <GoalsProvider>");
  return ctx;
}
