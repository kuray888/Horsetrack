import type { Skill } from "@/coach/exerciseSkills";
import type { ProgramFocus } from "@/coach/program";
import type { SessionIntensity, SessionType } from "@/lib/sessionContent";

/**
 * Les blocs de programme réellement planifiés (« Tout ajouter au planning »),
 * par cheval, sur l'appareil : de quoi varier le bloc suivant (exercices
 * renouvelés, rang du bloc, axe qui change). Pur, testé.
 */
/** Une séance du bloc telle qu'elle a été proposée au départ (ou refaite par l'adaptation). */
export type BlockSession = { date: string; type: SessionType; durationMin: number; intensity: SessionIntensity; exerciseIds: string[]; retest?: boolean };
export type BlockStatus = "active" | "finished" | "paused" | "abandoned";

export type ProgramBlock = {
  id: string;
  horseId: string;
  kind: "fitness" | "focus" | "competition" | "reprise";
  focus?: ProgramFocus;
  /** Lundi de la première semaine, AAAA-MM-JJ. */
  startedAt: string;
  /** Jour où le cavalier l'a commencé (AAAA-MM-JJ) : une séance faite entre
   * ce jour et le premier lundi compte en avance pour la semaine 1. */
  createdOn?: string;
  /** Une séance était déjà notée le jour où on l'a commencé : ce jour-là ne
   * compte pas pour le programme (elle n'en faisait pas partie). */
  createdDayBusy?: boolean;
  /** Ajusté tout seul après une semaine faite à moins de moitié (Premium) :
   * le rang de cette semaine, pour le dire sur la carte la semaine suivante. */
  heldAfterWeek?: number;
  /** Pourquoi : semaine trop peu faite, ou jugée dure. */
  heldReason?: "missed" | "hard";
  weeks: number;
  /** Exercices des séances planifiées. */
  exerciseIds: string[];
  /** Photo du bloc : rouvert, il se montre tel qu'il a été commencé. */
  sessions?: BlockSession[];
  /** Rang du bloc et exercices écartés, pour refaire la suite à l'identique. */
  blockIndex?: number;
  avoidExerciseIds?: string[];
  /** Difficulté de départ décalée d'un cran (coach/exerciseLevels.ts) : -1, 0 ou +1. */
  levelShift?: number;
  /** « Par rapport à la semaine 1 ? » après la séance de reprise. */
  retestResult?: RetestResult;
  /** « Tu veux travailler quoi ? » (coach/exerciseSkills.ts). */
  skill?: Skill;
  /** Arrêté par le cavalier (« abandoned ») ; le reste se déduit des dates. */
  status?: BlockStatus;
  adaptedAt?: string;
  /** Le bilan de fin a été ouvert. */
  summarySeenAt?: string;
  /** Dernière modification (ISO) : la plus récente gagne entre deux appareils. */
  updatedAt?: string;
};

const MAX_BLOCKS = 24;
const isGoal = (b: ProgramBlock) => b.kind === "fitness" || b.kind === "focus";
export const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
};

/** Ajoute (ou remplace, même id) un bloc ; les plus anciens tombent au-delà de 24. */
export function addBlock(history: readonly ProgramBlock[], block: ProgramBlock): ProgramBlock[] {
  return [...history.filter((b) => b.id !== block.id), block].sort((a, b) => a.startedAt.localeCompare(b.startedAt)).slice(-MAX_BLOCKS);
}

/** Blocs d'objectif (remise en forme, progresser) de ce cheval, commencés avant `before`. */
export function goalBlocksBefore(history: readonly ProgramBlock[], horseId: string, before: Date): ProgramBlock[] {
  return history.filter((b) => b.horseId === horseId && isGoal(b) && b.status !== "abandoned" && toDate(b.startedAt) < before).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

/** Ce qui distingue le bloc qui commence à `before` de ceux d'avant : son rang et
 * les exercices du bloc précédent. Les blocs commencés à cette date ou après
 * (dont celui qu'on vient de planifier) ne comptent pas : rouvrir un programme
 * planifié le montre tel quel. */
export function blockOptionsFor(
  history: readonly ProgramBlock[],
  horseId: string,
  before: Date,
  /** Ce que le cheval a fait du dernier programme (programBlock.ts,
   * blockOutcome) : mené au bout, jugé dur. Absent = on ne sait pas. */
  judge?: (b: ProgramBlock) => BlockOutcome
): { blockIndex: number; avoidExerciseIds: string[]; levelShift: number } {
  const previous = goalBlocksBefore(history, horseId, before);
  const last = previous[previous.length - 1];
  // Les exercices de TOUS les programmes d'avant (décision du 2026-12-14 : le
  // 3e reprenait 8 séances du 1er) ; s'il n'en reste plus, composeExercises
  // retombe sur la règle du niveau et du matériel.
  return { blockIndex: previous.length, avoidExerciseIds: previous.flatMap((b) => b.exerciseIds ?? []), levelShift: nextLevelShift(last, last && judge ? judge(last) : undefined) };
}

/** Ce que le cheval a fait d'un programme fini. */
export type BlockOutcome = { completed: boolean; feltHard: boolean };

/**
 * Le tout premier programme du cavalier (arrêtés compris, tous chevaux) :
 * seul lui a sa semaine 1 détaillée en gratuit — arrêter puis recommencer ne
 * redonne pas une semaine offerte. `blockId` null : aucun programme encore
 * (la fiche d'un programme pas commencé). Pur, testé.
 */
export function isFirstProgram(history: readonly ProgramBlock[], blockId: string | null): boolean {
  const goals = history.filter(isGoal);
  if (blockId === null) return goals.length === 0;
  const first = [...goals].sort((a, b) => a.startedAt.localeCompare(b.startedAt) || (a.createdOn ?? "").localeCompare(b.createdOn ?? "") || a.id.localeCompare(b.id))[0];
  return first?.id === blockId;
}

export type RetestResult = "better" | "same" | "worse";
export const RETEST_RESULTS: readonly RetestResult[] = ["better", "same", "worse"];

/** La difficulté de départ du bloc suivant (décision du 2026-12-12) : « mieux
 * qu'en semaine 1 » la monte d'un cran, « moins bien » la baisse ; sans
 * réponse ou « pareil », elle reste. Jamais plus d'un cran d'écart. */
export function nextLevelShift(last: Pick<ProgramBlock, "levelShift" | "retestResult"> | undefined, outcome?: BlockOutcome): number {
  const from = last?.levelShift ?? 0;
  // « Moins bien » au bilan, ou séances jugées surtout dures : jamais plus haut.
  // « Mieux », ou programme mené au bout sans être jugé dur (décision du
  // 2026-12-14 : sans bilan, la difficulté repartait de zéro) : un cran plus haut.
  const delta =
    last?.retestResult === "worse" ? -1 : outcome?.feltHard ? 0 : last?.retestResult === "better" || outcome?.completed ? 1 : 0;
  return Math.max(-1, Math.min(1, from + delta));
}

/** Le bloc d'objectif en cours (ou qui commence lundi prochain), s'il y en a un. */
export function activeBlock(history: readonly ProgramBlock[], horseId: string, now: Date): ProgramBlock | null {
  return (
    history.find((b) => {
      if (b.horseId !== horseId || !isGoal(b) || b.status === "abandoned") return false;
      const end = toDate(b.startedAt);
      end.setDate(end.getDate() + b.weeks * 7);
      // Un bloc qui commence lundi prochain (semaine en cours déjà pleine,
      // coach/program.ts) est déjà « en cours » : on le voit dès aujourd'hui.
      return now < end;
    }) ?? null
  );
}

/** Le dernier bloc d'objectif fini dont le bilan n'a pas encore été ouvert. */
export function finishedUnseenBlock(history: readonly ProgramBlock[], horseId: string, now: Date): ProgramBlock | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return (
    [...history].reverse().find((b) => {
      if (b.horseId !== horseId || !isGoal(b) || b.status === "abandoned" || b.summarySeenAt) return false;
      const end = toDate(b.startedAt);
      end.setDate(end.getDate() + b.weeks * 7);
      return today >= end;
    }) ?? null
  );
}

/**
 * Fusion avec le serveur : la version la plus récente (`updatedAt`) de chaque
 * bloc gagne ; un bloc que le serveur n'a pas est gardé (il sera renvoyé), un
 * bloc qu'il a et qu'on n'a pas est ajouté (autre appareil, réinstallation).
 * Plafond de 24 blocs, comme `addBlock`. Pur, testé.
 */
export function mergeBlocksFromServer(
  local: readonly ProgramBlock[],
  remote: readonly ProgramBlock[],
  /** Bloc en cours d'envoi, en attente ou envoyé sans confirmation : sa version locale gagne, sans renvoi. */
  isProtected: (id: string) => boolean = () => false
): { items: ProgramBlock[]; toPush: ProgramBlock[]; changed: boolean } {
  const stamp = (b: ProgramBlock | undefined) => b?.updatedAt ?? "";
  const remoteById = new Map(remote.map((b) => [b.id, b]));
  const localById = new Map(local.map((b) => [b.id, b]));
  const items: ProgramBlock[] = [];
  const toPush: ProgramBlock[] = [];
  let changed = false;
  for (const l of local) {
    const r = remoteById.get(l.id);
    if (isProtected(l.id)) {
      items.push(l);
      // Commencé avant que la table existe : l'écriture est restée « en attente »
      // sans jamais partir ; absent du serveur, il repart à chaque relecture
      // (un upsert est sans danger).
      if (!r) toPush.push(l);
      continue;
    }
    if (!r) {
      items.push(l);
      toPush.push(l);
    } else if (stamp(r) > stamp(l)) {
      items.push(r);
      changed = true;
    } else {
      items.push(l);
      if (stamp(l) > stamp(r)) toPush.push(l);
    }
  }
  for (const r of remote) {
    if (localById.has(r.id) || isProtected(r.id)) continue;
    items.push(r);
    changed = true;
  }
  const capped = items.sort((a, b) => a.startedAt.localeCompare(b.startedAt)).slice(-MAX_BLOCKS);
  if (capped.length !== local.length) changed = true;
  return { items: capped, toPush, changed };
}

/** La ligne « programme » de la carte « Ton coach » de l'Accueil (décision du
 * 2026-12-11 : le programme est mis en avant) : le bloc en cours, sinon une
 * invitation à en choisir un (le suivant s'il y en a déjà eu). Rien quand un
 * bilan attend : la carte d'aide « Bloc terminé » s'en charge. */
export type HomeProgramRow = { kind: "running"; block: ProgramBlock } | { kind: "discover" } | { kind: "next" } | null;

export function homeProgramRow(history: readonly ProgramBlock[], horseId: string, now: Date): HomeProgramRow {
  const running = activeBlock(history, horseId, now);
  if (running) return { kind: "running", block: running };
  if (finishedUnseenBlock(history, horseId, now)) return null;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return goalBlocksBefore(history, horseId, tomorrow).length > 0 ? { kind: "next" } : { kind: "discover" };
}
