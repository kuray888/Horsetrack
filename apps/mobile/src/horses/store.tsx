import { horsesAfterLeaving } from "@/horses/leaveShared";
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
import * as SecureStore from "expo-secure-store";
import { readJsonChecked, removeJson, writeJson as writeJsonRaw } from "@/lib/localStore";
import { deleteHorseRemote, pushHorses } from "@/lib/cloudSync";
import { mergeRemote, pickFileUrl, unsyncedLocalIds } from "@/lib/mergeRemote";
import { noteRemoteSnapshot, syncGuard } from "@/lib/remoteIndex";
import { pendingIdsFor } from "@/lib/syncQueue";
import { resolveLocalFileUri } from "@/lib/imagePicker";
import { File } from "expo-file-system";
import { horseIdsWithUnsentPhoto, photoRemovedAfterEdit } from "@/horses/photoSync";
import { useSubscription } from "@/subscription/store";
import { withKeyLock } from "@/lib/keyLock";
import type { CollaboratorRole } from "@/lib/sharing";
import type {
  Discipline,
  HorseDraft,
  HorseFitnessLevel,
  HorseLevel,
  HorseRecoveryStatus,
  HorseSex,
  HorseWorkload,
} from "@/onboarding/store";

/**
 * Écurie de l'utilisateur, persistée localement et sauvegardée vers Supabase
 * en best-effort (cf. lib/cloudSync.ts) — accessible depuis tout l'app, pas seulement
 * pendant l'onboarding (dont le store est démonté une fois sorti du groupe
 * de routes (onboarding)).
 */

/** La lecture du fichier de l'écurie a échoué : pas d'écriture par-dessus (cf. useEffect de lecture). */
let readFailed = false;
function writeStable(key: string, value: unknown) {
  if (readFailed) return;
  return writeJsonRaw(key, value);
}

const STORAGE_KEY = "horses_v1";
const SELECTED_KEY = "selected_horse_id_v1";

export type Injury = {
  id: string;
  type: string;
  occurredAt: Date | null;
  recoveryStatus: HorseRecoveryStatus | null;
  note: string;
};

/** Ne garde que les champs de `Horse` : les lignes relues du serveur portent
 * aussi des colonnes techniques (ownerId, dates, jointures), qui feraient
 * paraître chaque cheval « modifié » à chaque relecture. */
export function normalizeRemoteHorse(h: Horse): Horse {
  return {
    id: h.id,
    name: h.name,
    emoji: h.emoji,
    photoUrl: h.photoUrl,
    photoPath: h.photoPath,
    birthYear: h.birthYear,
    sex: h.sex,
    breed: h.breed,
    coat: h.coat,
    heightCm: h.heightCm,
    weightKg: h.weightKg,
    discipline: h.discipline,
    level: h.level,
    fitnessLevel: h.fitnessLevel,
    workload: h.workload,
    isPrimary: h.isPrimary,
    strengths: h.strengths,
    weaknesses: h.weaknesses,
    temperament: h.temperament,
    healthConditions: h.healthConditions,
    restDayActivities: h.restDayActivities,
    injuries: h.injuries,
    sharedRole: h.sharedRole,
    sharedFullAccess: h.sharedFullAccess,
  };
}

export type Horse = {
  id: string;
  name: string;
  emoji: string;
  /** URI à afficher immédiatement : URI locale fraîchement choisie (via
   * lib/imagePicker.ts, pas encore uploadée) OU URL signée régénérée au pull
   * (cf. cloudSync.ts mapRemoteHorse) — jamais persistée telle quelle en base,
   * cf. photoPath. Null tant qu'aucune photo n'a été ajoutée. */
  photoUrl: string | null;
  /** Chemin durable dans le bucket Storage "horse-photos", géré exclusivement
   * par la synchro (cf. cloudSync.ts pushHorses/mapRemoteHorse) — jamais
   * modifié directement par le formulaire. Sert à savoir si une photo a déjà
   * été envoyée dans le cloud, indépendamment de la valeur locale de photoUrl. */
  photoPath: string | null;
  /** Photo retirée par l'utilisateur, suppression pas encore faite côté
   * serveur (cf. horses/photoSync.ts horsePhotoAction). Propre à l'appareil :
   * un `photoUrl` vide ne suffit pas, il peut venir d'un lien signé raté. */
  photoRemoved?: boolean;
  birthYear: number | null;
  sex: HorseSex | null;
  breed: string | null;
  coat: string | null;
  heightCm: number | null;
  weightKg: number | null;
  discipline: Discipline;
  level: HorseLevel;
  fitnessLevel: HorseFitnessLevel | null;
  workload: HorseWorkload | null;
  isPrimary: boolean;
  strengths: string[];
  weaknesses: string[];
  temperament: string[];
  healthConditions: string[];
  /** Ce que fait le cheval les jours sans séance (paddock, longe...) — affiché
   * sur les jours de repos dans Planning/Today. */
  restDayActivities: string[];
  injuries: Injury[];
  /** null = cheval possédé. Renseigné si ce cheval est partagé AVEC
   * l'utilisateur courant (cf. lib/sharing.ts) — pilote le mode lecture seule
   * du profil et l'exclusion du quota de chevaux du palier (cf. profile.tsx,
   * today.tsx). Un cheval partagé n'est jamais retourné par `pushHorses` (cf.
   * cloudSync.ts), seulement par `pullSharedHorses`. */
  sharedRole: CollaboratorRole | null;
  /** Partage d'avant les droits par rôle : garde les droits d'alors (cf. lib/permissions.ts). */
  sharedFullAccess?: boolean;
};

export type NewHorse = {
  name: string;
  photoUrl: string | null;
  birthYear: number | null;
  sex: HorseSex | null;
  breed: string | null;
  coat: string | null;
  heightCm: number | null;
  weightKg: number | null;
  discipline: Discipline;
  level: HorseLevel;
  fitnessLevel: HorseFitnessLevel | null;
  workload: HorseWorkload | null;
  strengths: string[];
  weaknesses: string[];
  temperament: string[];
  healthConditions: string[];
  restDayActivities: string[];
  injuries: Injury[];
};

// Aucune donnée de démonstration (cf. même choix déjà fait sur
// agenda/store.tsx, audit produit du 2026-09-03) : un cheval fictif ("Tornado")
// ici s'affichait brièvement sur Today/Chevaux/Horse Hub à chaque lancement
// froid, le temps que la vraie lecture SecureStore résolve — indiscernable
// d'une vraie écurie pour l'utilisateur (cf. audit du 2026-09-09).
const DEFAULT_HORSES: Horse[] = [];

/** Active une activité différente selon le jour de la semaine (0 = lundi ...
 * 6 = dimanche) plutôt que d'afficher toute la liste choisie à chaque jour de
 * repos : un cheval qui va au paddock certains jours et reste au box d'autres
 * jours a une routine cohérente — pas un mélange de toutes ses activités à la
 * fois. Avec une seule activité choisie, elle s'applique à tous les jours de
 * repos (comportement inchangé). */
export function restDayActivityFor(horse: Horse, dayOffset: number): string | null {
  if (horse.restDayActivities.length === 0) return null;
  return horse.restDayActivities[dayOffset % horse.restDayActivities.length];
}

function generateId(): string {
  return `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** JSON.parse renvoie les dates de blessures en string — on les remet en Date à
 * la lecture. Comble aussi les champs ajoutés après coup (ex: restDayActivities)
 * absents des chevaux sauvegardés avant leur introduction — sans ça, un cheval
 * créé avant cet ajout charge `undefined` au lieu d'un tableau vide et fait
 * planter tout appel à `.length`/`.join()` dessus (cf. Today/Planning sur un
 * jour de repos). */
function reviveHorses(horses: Horse[]): Horse[] {
  return horses.map((h) => ({
    ...h,
    restDayActivities: h.restDayActivities ?? [],
    sharedRole: h.sharedRole ?? null,
    sharedFullAccess: h.sharedFullAccess ?? false,
    // Chevaux sauvegardés localement avant l'introduction de photoPath
    // (2026-09-04) : jamais uploadée, photoUrl reste une URI locale valide sur
    // cet appareil (cf. lib/imagePicker.ts, stockage persistant) — rien à
    // migrer, juste combler le champ pour ne pas planter le typage.
    photoPath: h.photoPath ?? null,
    // Reconstruit contre le dossier documents actuel (cf. lib/imagePicker.ts
    // resolveLocalFileUri) — sans ça, une photo locale jamais uploadée
    // disparaissait après chaque mise à jour/réinstallation de l'app (cf.
    // audit du 2026-09-09).
    photoUrl: resolveLocalFileUri(h.photoUrl),
    coat: h.coat ?? null,
    injuries: h.injuries.map((i) => ({
      ...i,
      occurredAt: i.occurredAt ? new Date(i.occurredAt) : null,
    })),
  }));
}

/** Cheval avec discipline/niveau garantis non-null — l'onboarding ne demande
 * plus ces champs pour un nouveau cheval (cf. onboarding/options.ts), donc
 * (onboarding)/paywall.tsx les remplit par défaut depuis les réponses du
 * cavalier avant d'appeler replaceHorses ci-dessous. */
type CompletedHorseDraft = HorseDraft & { discipline: Discipline; level: HorseLevel };

function fromDraft(draft: CompletedHorseDraft): Horse {
  return {
    id: generateId(),
    name: draft.name.trim(),
    emoji: "🐴",
    photoUrl: draft.photoUrl,
    // Jamais encore envoyée dans le cloud à ce stade — persist()/pushHorses()
    // s'en charge dès la première synchro (cf. plus bas).
    photoPath: null,
    birthYear: draft.birthYear,
    sex: draft.sex,
    breed: draft.breed,
    coat: draft.coat,
    heightCm: draft.heightCm,
    weightKg: draft.weightKg,
    discipline: draft.discipline,
    level: draft.level,
    fitnessLevel: draft.fitnessLevel,
    workload: draft.workload,
    isPrimary: draft.isPrimary,
    strengths: draft.strengths,
    weaknesses: draft.weaknesses,
    temperament: draft.temperament,
    healthConditions: draft.healthConditions,
    restDayActivities: draft.restDayActivities,
    sharedRole: null,
    injuries: draft.injuries.map((i) => ({
      id: generateId(),
      type: i.type,
      occurredAt: i.occurredAt,
      recoveryStatus: i.recoveryStatus,
      note: i.note,
    })),
  };
}

type HorsesContextValue = {
  loading: boolean;
  horses: Horse[];
  addHorse: (horse: NewHorse) => void;
  updateHorse: (id: string, horse: NewHorse) => void;
  /** Ne modifie que les antécédents de santé d'un cheval POSSÉDÉ (conditions
   * et/ou blessures) — pour l'écran Santé, qui ne doit jamais réécrire le
   * reste de la fiche avec les valeurs qu'il avait au moment de son rendu.
   * No-op pour un cheval partagé (lecture seule, cf. Horse.sharedRole). */
  updateHorseHealth: (id: string, patch: Partial<Pick<Horse, "healthConditions" | "injuries">>) => void;
  /** Remplace toute l'écurie par les chevaux de l'onboarding — appelé une
   * seule fois à la fin du parcours (cf. (onboarding)/paywall.tsx). Renvoie
   * le cheval principal créé et la promesse de son envoi au serveur (jamais
   * rejetée), pour y rattacher le premier soin ou la première séance une fois
   * le cheval connu du serveur. */
  replaceHorses: (drafts: HorseDraft[]) => { primaryId: string | null; synced: Promise<unknown> };
  /** Restaure l'écurie depuis une sauvegarde cloud (cf. lib/cloudSync.ts) —
   * distinct de replaceHorses : prend des Horse déjà complets, pas des
   * brouillons d'onboarding, et ne republie pas vers le cloud. */
  hydrateFromCloud: (horses: Horse[]) => void;
  /** Fusionne une relecture du serveur (chevaux possédés + partagés) sans
   * écraser les modifications locales pas encore envoyées. Renvoie false si
   * la fusion a été reportée (écurie locale pas entièrement synchronisée). */
  mergeFromCloud: (owned: Horse[], shared: Horse[], pullStartedAt: number) => boolean;
  updateHorsePhoto: (id: string, photoUrl: string) => void;
  /** Retire un cheval possédé de l'écurie (jamais un cheval partagé) — no-op
   * si c'est le dernier cheval possédé : Today/Horse Hub/etc. supposent
   * `selectedHorse` toujours non-null, l'écurie ne doit jamais devenir vide.
   * Réassigne isPrimary/selectedHorse si le cheval supprimé les portait. */
  removeHorse: (id: string) => void;
  /** Retire de CET appareil un cheval partagé que la personne vient de quitter
   * (la ligne de partage est déjà supprimée côté serveur, cf. lib/sharing.ts
   * leaveSharedHorse). Ne supprime rien chez le propriétaire ; no-op pour un
   * cheval possédé. */
  dropSharedHorse: (id: string) => void;
  /** Cheval actuellement sélectionné (cf. sélecteur sur Today) — pilote les
   * séances/rendez-vous/journal affichés ailleurs dans l'app. */
  selectedHorse: Horse | null;
  selectHorse: (id: string) => void;
  /** Efface l'écurie locale (cf. suppression de compte dans Profil) — remet
   * l'état exactement comme à l'installation, pas juste un tableau vide. */
  clearAll: () => Promise<void>;
  /** true si la dernière tentative de synchro a rencontré une vraie erreur
   * réseau/serveur (pas le quota du palier gratuit) — cf. audit du
   * 2026-09-16. Purement indicatif, ne bloque jamais l'usage de l'app. */
  syncFailed: boolean;
  /** Retente la synchro de l'écurie actuelle (cf. tirer-pour-rafraîchir sur
   * l'onglet Chevaux) — mêmes garanties best-effort que persist(), la
   * promesse se résout une fois la tentative terminée (jamais rejetée),
   * pour piloter un indicateur de chargement. */
  retrySync: () => Promise<void>;
};

const HorsesContext = createContext<HorsesContextValue | null>(null);

/** Nouvelles tentatives quand le serveur refuse un cheval que l'app croit
 * autorisé (Premium pas encore reconnu côté serveur) : au bout de 10 s, 20 s
 * puis 30 s. Au-delà, le bandeau « non synchronisé » de l'onglet Chevaux
 * (« Réessayer ») prend le relais. */
const QUOTA_RETRY_DELAY_MS = 10_000;
const QUOTA_RETRY_MAX_ATTEMPTS = 3;

export function HorsesProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [horses, setHorses] = useState<Horse[]>(DEFAULT_HORSES);
  const [selectedHorseId, setSelectedHorseId] = useState<string | null>(null);
  // État volatile (jamais persisté) : reflète uniquement la dernière
  // tentative de synchro, pas un historique — cf. audit du 2026-09-16, cette
  // information n'existait nulle part avant (échecs seulement en
  // console.warn). Ne bloque jamais rien, sert uniquement à afficher un
  // indicateur "non synchronisé" quand une vraie erreur réseau/serveur
  // survient (pas le quota du palier gratuit, qui a son propre traitement).
  const [syncFailed, setSyncFailed] = useState(false);
  // Ref et non state : lu au moment exact du push suivant (pas de closure
  // périmée) et ne doit déclencher aucun rendu — cf. son usage dans persist().
  const needsFullSyncRef = useRef(false);
  // Le compte est-il Premium d'après l'app (RevenueCat / essai promo) ? Lu au
  // moment où le serveur refuse un cheval, cf. persist() : le serveur applique
  // SON quota (rider_profiles.subscriptionStatus, tenu à jour par le webhook
  // RevenueCat), qui peut retarder de quelques secondes sur l'état local.
  const { isActiveOrTrialing } = useSubscription();
  const premiumRef = useRef(isActiveOrTrialing);
  const horsesRef = useRef<Horse[]>(horses);
  const persistRef = useRef<((next: Horse[], changedIds?: string[]) => Promise<void>) | null>(null);
  const quotaRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quotaRetryAttemptsRef = useRef(0);
  /** Chevaux dont on a déjà tenté de renvoyer la photo pendant ce lancement
   * (cf. mergeFromCloud) : une seule tentative, jamais de boucle. */
  const photoResentRef = useRef(new Set<string>());
  useEffect(() => {
    premiumRef.current = isActiveOrTrialing;
    horsesRef.current = horses;
  }, [isActiveOrTrialing, horses]);
  useEffect(
    () => () => {
      if (quotaRetryTimerRef.current) clearTimeout(quotaRetryTimerRef.current);
    },
    []
  );

  useEffect(() => {
    // L'écurie part dans un fichier JSON (cf. lib/localStore.ts, qui migre
    // l'ancienne valeur SecureStore à la première lecture) ; l'identifiant du
    // cheval actif reste dans SecureStore — court, et lu au tout premier
    // rendu de chaque écran.
    Promise.all([readJsonChecked<Horse[]>(STORAGE_KEY, DEFAULT_HORSES), SecureStore.getItemAsync(SELECTED_KEY)])
      .then(([read, rawSelected]) => {
        // Lecture ratée (délai dépassé, fichier illisible) : on n'écrit plus
        // par-dessus le fichier de l'écurie tant que l'app tourne (audit du
        // 2026-12-12), sinon le premier changement effaçait les chevaux.
        if (!read.ok) readFailed = true;
        const loaded: Horse[] = reviveHorses(read.value);
        setHorses(loaded);
        setSelectedHorseId(rawSelected ?? loaded.find((h) => h.isPrimary)?.id ?? loaded[0]?.id ?? null);
      })
      .catch((e) => console.warn("[horses] lecture du stockage local échouée, écurie par défaut", e))
      .finally(() => setLoading(false));
  }, []);

  const persist = useCallback(
    // Le retour (résolu une fois la synchro tentée, jamais rejeté) sert
    // uniquement à retrySync() ci-dessous, pour piloter le spinner du
    // tirer-pour-rafraîchir — tous les appels existants l'ignorent déjà
    // (fire-and-forget), cf. commentaire "best-effort" juste en dessous.
    //
    // `changedIds` (cf. cloudSync.ts pushHorses `onlyIds`) : restreint
    // l'upsert au(x) cheval(aux) réellement modifié(s) — omis, TOUS les
    // chevaux fournis sont republiés. Cf. audit du 2026-09-16 : sans ça,
    // renommer un cheval d'une écurie de 5 déclenchait 5 upserts + une
    // lecture de nettoyage à chaque frappe. Ne PAS passer `changedIds` quand
    // l'écurie elle-même change de composition (ajout/suppression/remplacement) :
    // le nettoyage des chevaux obsolètes côté serveur ne tourne alors plus
    // (cf. pushHorses), il faut le push global pour rester correct.
    (next: Horse[], changedIds?: string[]) => {
      writeStable(STORAGE_KEY, next);
      // Rattrapage : tant qu'un push précédent n'a pas abouti (erreur réseau,
      // ou profil serveur pas encore créé), on ignore `changedIds` et on
      // republie TOUT. Sans ça, le cheval resté non synchronisé ne serait
      // jamais retenté : avant l'introduction du push ciblé, chaque
      // modification republiait l'écurie entière et rattrapait donc
      // implicitement les échecs précédents — ce filet avait disparu avec
      // l'optimisation (cf. audit du 2026-09-17).
      // Best-effort, jamais bloquant : cf. lib/cloudSync.ts. Une régénération de
      // programme/affichage local ne doit jamais attendre le réseau. Exclut les
      // chevaux partagés : on n'en est pas propriétaire, les réécrire serait
      // sans effet (RLS bloque, cf. owns_rider_profile) et inutile.
      //
      // Un push à la fois (cf. lib/keyLock) : chaque push d'un cheval remplace
      // ses tags côté serveur (suppression puis réinsertion, cf.
      // pushHorseTraitsAndInjuries). Deux pushs qui se chevauchent — cocher
      // plusieurs problèmes de santé à la suite sur l'écran Santé en lance un
      // par tap — laissaient les tags en double. `catchUp` est lu au moment de
      // partir, pas à l'appel : il doit refléter le résultat du push précédent.
      return withKeyLock("horses-push", () => {
        const catchUp = needsFullSyncRef.current;
        return pushHorses(next.filter((h) => !h.sharedRole), catchUp ? undefined : changedIds);
      })
        .then(({ photoUpdates, rejectedIds, hadUnexpectedError, skipped }) => {
          // Invariant : `needsFullSyncRef` faux ⟺ tout était synchronisé au
          // dernier push. Un push ciblé qui réussit alors que le drapeau
          // était déjà faux suffit donc à affirmer que plus rien n'est en
          // attente. `skipped` n'est pas une erreur à afficher (cas normal
          // pendant l'onboarding) mais laisse bien l'écurie à resynchroniser.
          // Cheval refusé par le quota serveur alors que l'app se sait Premium :
          // l'abonnement n'est simplement pas encore reconnu côté serveur
          // (webhook RevenueCat en retard). Supprimer le cheval localement lui
          // faisait « apparaître une seconde puis disparaître » juste après
          // l'achat du Premium — on le garde et on retente (cf. plus bas).
          const keepRejected = rejectedIds.length > 0 && premiumRef.current;
          needsFullSyncRef.current = hadUnexpectedError || skipped || keepRejected;
          setSyncFailed(hadUnexpectedError || keepRejected);
          if (keepRejected) {
            if (quotaRetryAttemptsRef.current < QUOTA_RETRY_MAX_ATTEMPTS && !quotaRetryTimerRef.current) {
              quotaRetryAttemptsRef.current += 1;
              quotaRetryTimerRef.current = setTimeout(() => {
                quotaRetryTimerRef.current = null;
                persistRef.current?.(horsesRef.current);
              }, QUOTA_RETRY_DELAY_MS * quotaRetryAttemptsRef.current);
            }
          } else if (rejectedIds.length === 0 && !hadUnexpectedError) {
            quotaRetryAttemptsRef.current = 0;
          }
          if (photoUpdates.length === 0 && (rejectedIds.length === 0 || keepRejected)) return;
          setHorses((prev) => {
            // Reporte le photoPath résultant d'un upload/suppression de photo
            // (cf. cloudSync.ts pushHorses) dans l'état local — sans ça, une photo
            // tout juste uploadée resterait marquée "pas encore envoyée" jusqu'à
            // la prochaine synchro et serait ré-uploadée inutilement.
            let merged = prev.map((h) => {
              const update = photoUpdates.find((u) => u.id === h.id);
              // Suppression faite côté serveur, ou nouvelle photo envoyée :
              // plus rien à retirer.
              return update ? { ...h, photoPath: update.photoPath, photoRemoved: false } : h;
            });
            if (rejectedIds.length > 0 && !keepRejected) {
              // Cheval refusé par le trigger enforce_horse_quota (palier
              // gratuit déjà à sa limite, cf. cloudSync.ts pushHorses) : il
              // n'a jamais existé côté serveur et n'existera jamais tant que
              // le compte reste sur ce palier. Le garder en local le rendrait
              // fantôme pour toujours, cf. audit du 2026-09-16 — on le retire
              // ici plutôt que via removeHorse() : ce n'est pas une
              // suppression demandée par l'utilisateur, donc son garde-fou
              // "au moins un cheval possédé" ne s'applique pas.
              merged = merged.filter((h) => !rejectedIds.includes(h.id));
              if (merged.length > 0 && !merged.some((h) => h.isPrimary)) {
                const fallbackId = merged.find((h) => !h.sharedRole)?.id;
                merged = merged.map((h) => (h.id === fallbackId ? { ...h, isPrimary: true } : h));
              }
              if (rejectedIds.includes(selectedHorseId ?? "")) {
                const fallbackId =
                  merged.find((h) => h.isPrimary)?.id ?? merged.find((h) => !h.sharedRole)?.id ?? merged[0]?.id ?? null;
                setSelectedHorseId(fallbackId);
                if (fallbackId) SecureStore.setItemAsync(SELECTED_KEY, fallbackId).catch(() => {});
              }
            }
            writeStable(STORAGE_KEY, merged);
            return merged;
          });
        })
        .catch(() => {
          needsFullSyncRef.current = true;
          setSyncFailed(true);
        });
    },
    [selectedHorseId]
  );
  useEffect(() => {
    persistRef.current = persist;
  }, [persist]);

  const addHorse = useCallback(
    (horse: NewHorse) => {
      const id = generateId();
      setHorses((prev) => {
        const next = [...prev, { ...horse, id, emoji: "🐴", photoPath: null, isPrimary: false, sharedRole: null }];
        // Seul ce nouveau cheval a besoin d'être upserté (cf. cloudSync.ts
        // pushHorses `onlyIds`) — les autres n'ont pas changé.
        persist(next, [id]);
        return next;
      });
    },
    [persist]
  );

  const updateHorse = useCallback(
    (id: string, horse: NewHorse) => {
      setHorses((prev) => {
        const next = prev.map((h) =>
          h.id === id ? { ...h, ...horse, photoRemoved: photoRemovedAfterEdit(h, horse.photoUrl) } : h
        );
        persist(next, [id]);
        return next;
      });
    },
    [persist]
  );

  const updateHorseHealth = useCallback(
    (id: string, patch: Partial<Pick<Horse, "healthConditions" | "injuries">>) => {
      setHorses((prev) => {
        const target = prev.find((h) => h.id === id);
        if (!target || target.sharedRole) return prev;
        const next = prev.map((h) => (h.id === id ? { ...h, ...patch } : h));
        persist(next, [id]);
        return next;
      });
    },
    [persist]
  );

  const replaceHorses = useCallback(
    (drafts: HorseDraft[]) => {
      const completed = drafts.filter(
        (d): d is CompletedHorseDraft => d.name.trim().length > 0 && d.discipline !== null && d.level !== null
      );
      const next = completed.map(fromDraft);
      if (next.length > 0 && !next.some((h) => h.isPrimary)) next[0].isPrimary = true;

      setHorses(next);
      const synced = persist(next);

      const primaryId = next.find((h) => h.isPrimary)?.id ?? next[0]?.id ?? null;
      setSelectedHorseId(primaryId);
      if (primaryId) SecureStore.setItemAsync(SELECTED_KEY, primaryId).catch(() => {});
      return { primaryId, synced };
    },
    [persist]
  );

  const removeHorse = useCallback(
    (id: string) => {
      const target = horses.find((h) => h.id === id);
      if (!target || target.sharedRole) return;
      if (horses.filter((h) => !h.sharedRole).length <= 1) return;

      // Suppression explicite et ciblée côté serveur (ligne + photos) — le
      // push global qui suit ne supprime plus rien de lui-même (cf.
      // cloudSync.pushHorses).
      deleteHorseRemote(id).catch(() => {});

      let next = horses.filter((h) => h.id !== id);
      if (target.isPrimary) {
        const newPrimaryId = next.find((h) => !h.sharedRole)?.id;
        next = next.map((h) => (h.id === newPrimaryId ? { ...h, isPrimary: true } : h));
      }
      setHorses(next);
      persist(next);

      if (selectedHorseId === id) {
        const fallbackId =
          next.find((h) => h.isPrimary)?.id ?? next.find((h) => !h.sharedRole)?.id ?? next[0]?.id ?? null;
        setSelectedHorseId(fallbackId);
        if (fallbackId) SecureStore.setItemAsync(SELECTED_KEY, fallbackId).catch(() => {});
      }
    },
    [horses, persist, selectedHorseId]
  );

  const dropSharedHorse = useCallback(
    (id: string) => {
      const result = horsesAfterLeaving(horses, id, selectedHorseId);
      if (!result) return;
      setHorses(result.horses);
      // Écriture locale seulement : persist() ne pousse que les chevaux possédés.
      writeStable(STORAGE_KEY, result.horses);
      if (result.selectedId !== selectedHorseId) {
        setSelectedHorseId(result.selectedId);
        if (result.selectedId) SecureStore.setItemAsync(SELECTED_KEY, result.selectedId).catch(() => {});
      }
    },
    [horses, selectedHorseId]
  );

  const updateHorsePhoto = useCallback(
    (id: string, photoUrl: string) => {
      setHorses((prev) => {
        const next = prev.map((h) => (h.id === id ? { ...h, photoUrl, photoRemoved: false } : h));
        persist(next, [id]);
        return next;
      });
    },
    [persist]
  );

  // Hydrate l'écurie depuis une sauvegarde cloud (cf. lib/cloudSync.ts,
  // appelé par (auth)/login.tsx quand cet appareil n'a pas les données du
  // compte qui vient de se connecter). Persiste localement SANS repousser
  // vers le cloud : on vient justement d'en lire l'état, le republier serait
  // un aller-retour inutile.
  const hydrateFromCloud = useCallback((next: Horse[]) => {
    setHorses(next);
    writeStable(STORAGE_KEY, next);
    const primaryId = next.find((h) => h.isPrimary)?.id ?? next[0]?.id ?? null;
    setSelectedHorseId(primaryId);
    if (primaryId) SecureStore.setItemAsync(SELECTED_KEY, primaryId).catch(() => {});
  }, []);

  const mergeFromCloud = useCallback((owned: Horse[], shared: Horse[], pullStartedAt: number): boolean => {
    // Écurie locale pas entièrement envoyée (dernier envoi en échec, cheval
    // refusé…) : ses modifications n'existent qu'ici, on ne fusionne pas —
    // le prochain envoi réussi rétablira l'invariant, la relecture suivante
    // fusionnera.
    //
    // Ce renvoi n'était pourtant déclenché que par une modification : un
    // échec restait en suspens tant que l'utilisateur ne retouchait pas son
    // écurie. La relecture le relance elle-même.
    if (needsFullSyncRef.current) {
      persistRef.current?.(horsesRef.current);
      return false;
    }
    const remote = [...owned, ...shared].map(normalizeRemoteHorse);
    const guard = syncGuard("horses", pullStartedAt, pendingIdsFor("horses"));
    // Chevaux possédés jamais arrivés sur le serveur (refusés par le quota
    // alors que l'app se savait Premium, cf. persist `keepRejected` — ses 3
    // reprises épuisées, plus rien ne les renvoyait) : push global, comme
    // après un échec (cf. unsyncedLocalIds).
    const ownedLocal = horsesRef.current.filter((h) => !h.sharedRole);
    if (unsyncedLocalIds(ownedLocal, owned, guard).length > 0) {
      needsFullSyncRef.current = true;
      persistRef.current?.(horsesRef.current);
      return false;
    }
    // Photo jamais arrivée sur le serveur (cf. horses/photoSync.ts) : renvoyée
    // maintenant que le cheval y est. Envoi ciblé, la fusion continue (le
    // cheval est protégé pendant l'envoi).
    const photoIds = horseIdsWithUnsentPhoto(ownedLocal, owned, (uri) => {
      try {
        return new File(uri).exists;
      } catch {
        return false;
      }
    }).filter((id) => !photoResentRef.current.has(id));
    if (photoIds.length > 0) {
      photoIds.forEach((id) => photoResentRef.current.add(id));
      persistRef.current?.(horsesRef.current, photoIds);
    }
    // Champs propres à l'appareil : emoji, jours de repos (pas encore
    // synchronisés), photo locale tant que la photo distante n'a pas changé.
    // Photo retirée ici mais pas encore supprimée du serveur : elle ne doit
    // pas réapparaître à la relecture (le lien signé relu la rétablirait).
    const preserve = (l: Horse, r: Horse): Horse => {
      const removalPending = !!l.photoRemoved && l.photoPath === r.photoPath;
      return {
        ...r,
        emoji: l.emoji,
        restDayActivities: l.restDayActivities,
        photoUrl: removalPending ? null : pickFileUrl(l.photoUrl, l.photoPath, r.photoUrl, r.photoPath),
        ...(removalPending ? { photoRemoved: true } : {}),
      };
    };
    setHorses((list) => {
      const result = mergeRemote(list, remote, guard, preserve);
      if (result.changed) writeStable(STORAGE_KEY, result.items);
      return result.items;
    });
    noteRemoteSnapshot("horses", remote.map((h) => h.id), pullStartedAt);
    return true;
  }, []);

  const selectHorse = useCallback((id: string) => {
    setSelectedHorseId(id);
    SecureStore.setItemAsync(SELECTED_KEY, id).catch(() => {});
  }, []);

  const clearAll = useCallback(async () => {
    // Best-effort : cf. audit crash SecureStore Apple Sign In du 2026-09-09 —
    // ces deletes tournent dans le second Promise.all de
    // (auth)/login.tsx.afterSuccessfulAuth (compte jamais onboardé), un rejet
    // non catché ici plantait tout le groupe.
    await Promise.all([
      removeJson(STORAGE_KEY),
      SecureStore.deleteItemAsync(SELECTED_KEY).catch(() => {}),
    ]);
    setHorses(DEFAULT_HORSES);
    setSelectedHorseId(DEFAULT_HORSES.find((h) => h.isPrimary)?.id ?? DEFAULT_HORSES[0]?.id ?? null);
  }, []);

  const selectedHorse = useMemo(
    () => horses.find((h) => h.id === selectedHorseId) ?? horses.find((h) => h.isPrimary) ?? horses[0] ?? null,
    [horses, selectedHorseId]
  );

  const retrySync = useCallback(() => persist(horses), [persist, horses]);

  const value = useMemo<HorsesContextValue>(
    () => ({
      loading,
      horses,
      addHorse,
      updateHorse,
      updateHorseHealth,
      replaceHorses,
      hydrateFromCloud,
      mergeFromCloud,
      updateHorsePhoto,
      removeHorse,
      dropSharedHorse,
      selectedHorse,
      selectHorse,
      clearAll,
      syncFailed,
      retrySync,
    }),
    [
      loading,
      horses,
      addHorse,
      updateHorse,
      updateHorseHealth,
      replaceHorses,
      hydrateFromCloud,
      mergeFromCloud,
      updateHorsePhoto,
      removeHorse,
      dropSharedHorse,
      selectedHorse,
      selectHorse,
      clearAll,
      syncFailed,
      retrySync,
    ]
  );

  return <HorsesContext.Provider value={value}>{children}</HorsesContext.Provider>;
}

export function useHorses() {
  const ctx = useContext(HorsesContext);
  if (!ctx) throw new Error("useHorses doit être utilisé dans <HorsesProvider>");
  return ctx;
}
