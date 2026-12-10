import type { ProgramFocus } from "@/coach/program";

/**
 * Les blocs de programme réellement planifiés (« Tout ajouter au planning »),
 * par cheval, sur l'appareil : de quoi varier le bloc suivant (exercices
 * renouvelés, rang du bloc, axe qui change). Pur, testé.
 */
export type ProgramBlock = {
  id: string;
  horseId: string;
  kind: "fitness" | "focus" | "competition" | "reprise";
  focus?: ProgramFocus;
  /** Lundi de la première semaine, AAAA-MM-JJ. */
  startedAt: string;
  weeks: number;
  /** Exercices des séances planifiées. */
  exerciseIds: string[];
};

const MAX_BLOCKS = 24;
const isGoal = (b: ProgramBlock) => b.kind === "fitness" || b.kind === "focus";
const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
};

/** Ajoute (ou remplace, même id) un bloc ; les plus anciens tombent au-delà de 24. */
export function addBlock(history: readonly ProgramBlock[], block: ProgramBlock): ProgramBlock[] {
  return [...history.filter((b) => b.id !== block.id), block].sort((a, b) => a.startedAt.localeCompare(b.startedAt)).slice(-MAX_BLOCKS);
}

/** Blocs d'objectif (remise en forme, progresser) de ce cheval, commencés avant `before`. */
export function goalBlocksBefore(history: readonly ProgramBlock[], horseId: string, before: Date): ProgramBlock[] {
  return history.filter((b) => b.horseId === horseId && isGoal(b) && toDate(b.startedAt) < before).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

/** Ce qui distingue le bloc qui commence à `before` de ceux d'avant : son rang et
 * les exercices du bloc précédent. Les blocs commencés à cette date ou après
 * (dont celui qu'on vient de planifier) ne comptent pas : rouvrir un programme
 * planifié le montre tel quel. */
export function blockOptionsFor(history: readonly ProgramBlock[], horseId: string, before: Date): { blockIndex: number; avoidExerciseIds: string[] } {
  const previous = goalBlocksBefore(history, horseId, before);
  return { blockIndex: previous.length, avoidExerciseIds: previous[previous.length - 1]?.exerciseIds ?? [] };
}

/** Le bloc d'objectif en cours, s'il y en a un. */
export function activeBlock(history: readonly ProgramBlock[], horseId: string, now: Date): ProgramBlock | null {
  return (
    history.find((b) => {
      if (b.horseId !== horseId || !isGoal(b)) return false;
      const end = toDate(b.startedAt);
      end.setDate(end.getDate() + b.weeks * 7);
      return toDate(b.startedAt) <= now && now < end;
    }) ?? null
  );
}
