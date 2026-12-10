import type { CoachSessionInput } from "@/coach/facts";
import { SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import type { Grounds } from "@/coach/availability";
import { PROGRAM_FOCUSES, type ProgramFocus } from "@/coach/program";
import { FOCUS_LABEL } from "@/coach/programFocus";
import type { ProgramBlock } from "@/coach/programHistory";
import type { SessionType } from "@/lib/sessionContent";
import { t } from "@/i18n";

/**
 * Le prochain bloc proposé à un cavalier, d'après ce qu'il a VRAIMENT fait :
 * rythme tenu ces 4 dernières semaines, axe le moins travaillé ces 8
 * dernières, jamais deux fois le même axe de suite, terrain respecté. Sans IA,
 * sur l'appareil. Pur, testé.
 */
export type NextBlock = ({ kind: "fitness" } | { kind: "focus"; focus: ProgramFocus }) & { reason: string; number: number };

const DAY = 86_400_000;
const AXIS_TYPES: Record<ProgramFocus, readonly SessionType[]> = {
  flat: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT"],
  obstacles: ["OBSTACLE", "BARRES_AU_SOL"],
  outdoor: ["SORTIE_EXTERIEURE"],
};
const axisOf = (activity: string): ProgramFocus | null =>
  PROGRAM_FOCUSES.find((f) => AXIS_TYPES[f].some((ty) => SESSION_TYPE_INFO[ty].activity === activity)) ?? null;

export function nextBlock(input: {
  sessions: readonly CoachSessionInput[];
  /** Blocs d'objectif déjà faits sur ce cheval, du plus ancien au plus récent. */
  blocks: readonly ProgramBlock[];
  grounds?: Grounds;
  /** Séances voulues par semaine. */
  target: number;
  now: Date;
}): NextBlock {
  const { sessions, blocks, grounds, target, now } = input;
  const number = blocks.length + 1;
  const last = blocks[blocks.length - 1] ?? null;
  const ago = (s: CoachSessionInput) => (now.getTime() - s.date.getTime()) / DAY;
  const worked = sessions.filter((s) => s.completed && s.activityType !== "repos" && ago(s) >= 0);

  // Rythme : trop peu de séances ces 4 dernières semaines → on remet le rythme d'abord.
  const lastMonth = worked.filter((s) => ago(s) <= 28).length;
  if (lastMonth / 4 < target * 0.5 && last?.kind !== "fitness") {
    return { kind: "fitness", number, reason: t("Ces 4 dernières semaines, tu as monté moins que prévu : on remet d'abord le rythme.") };
  }

  const allowed = PROGRAM_FOCUSES.filter((f) => (f === "obstacles" ? grounds?.poles !== false || grounds?.jumps !== false : f === "outdoor" ? grounds?.trails !== false : true));
  const lastFocus = last?.kind === "focus" ? (last.focus ?? null) : null;
  const choices = allowed.length > 1 ? allowed.filter((f) => f !== lastFocus) : allowed;
  const count = (f: ProgramFocus) => worked.filter((s) => ago(s) <= 56 && axisOf(s.activityType) === f).length;
  // Égalité : on prend l'axe qui suit celui du dernier bloc.
  const order = (f: ProgramFocus) => (PROGRAM_FOCUSES.indexOf(f) - (lastFocus ? PROGRAM_FOCUSES.indexOf(lastFocus) : -1) + 3) % 3;
  const focus = [...choices].sort((a, b) => count(a) - count(b) || order(a) - order(b))[0] ?? "flat";

  const reason = lastFocus
    ? t("Le dernier bloc portait sur {last}, on change d'axe. Le moins travaillé ces 8 dernières semaines : {focus}.", { last: FOCUS_LABEL(lastFocus), focus: FOCUS_LABEL(focus) })
    : t("Ce que tu as le moins travaillé ces 8 dernières semaines : {focus}.", { focus: FOCUS_LABEL(focus) });
  return { kind: "focus", focus, number, reason };
}
