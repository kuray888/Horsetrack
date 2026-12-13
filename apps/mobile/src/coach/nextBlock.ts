import type { CoachSessionInput } from "@/coach/facts";
import { SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import type { Grounds } from "@/coach/availability";
import type { ProgramFocus } from "@/coach/program";
import { FOCUS_LABEL } from "@/coach/programFocus";
import type { ProgramBlock } from "@/coach/programHistory";
import type { SessionType } from "@/lib/sessionContent";
import { feelTrend, type SessionFeel } from "@/today/sessionFeel";
import { t } from "@/i18n";

/**
 * Le prochain bloc proposé à un cavalier, d'après ce qu'il a VRAIMENT fait :
 * rythme tenu ces 4 dernières semaines, axe le moins travaillé ces 8
 * dernières, jamais deux fois le même axe de suite, terrain respecté. Sans IA,
 * sur l'appareil. Pur, testé.
 */
export type NextBlock = ({ kind: "fitness" } | { kind: "focus"; focus: ProgramFocus }) & { reason: string; number: number };

const DAY = 86_400_000;
/** Axes de la rotation automatique. Le travail à pied reste un choix du
 * cavalier : rarement pratiqué, il serait sinon toujours « le moins travaillé ». */
type RotationFocus = "flat" | "obstacles" | "outdoor";
const ROTATION: readonly RotationFocus[] = ["flat", "obstacles", "outdoor"];
const AXIS_TYPES: Record<RotationFocus, readonly SessionType[]> = {
  flat: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT"],
  obstacles: ["OBSTACLE", "BARRES_AU_SOL"],
  outdoor: ["SORTIE_EXTERIEURE"],
};
const axisOf = (activity: string): RotationFocus | null =>
  ROTATION.find((f) => AXIS_TYPES[f].some((ty) => SESSION_TYPE_INFO[ty].activity === activity)) ?? null;

export function nextBlock(input: {
  sessions: readonly CoachSessionInput[];
  /** Blocs d'objectif déjà faits sur ce cheval, du plus ancien au plus récent. */
  blocks: readonly ProgramBlock[];
  grounds?: Grounds;
  /** Axes possibles pour ce cheval (coach/program.ts, possibleFocuses) ; absent = tous. */
  possible?: readonly ProgramFocus[];
  /** Séances voulues par semaine. */
  target: number;
  now: Date;
  /** « Comment c'était ? » (today/sessionFeel.ts). */
  feels?: readonly { date: Date; feel: SessionFeel }[];
}): NextBlock {
  const picked = pickNextBlock(input);
  // La reprise de la semaine 1 du dernier bloc (programHistory.ts, nextLevelShift).
  const last = input.blocks[input.blocks.length - 1];
  const note =
    last?.retestResult === "better"
      ? t("Mieux qu'en semaine 1 au dernier programme : celui-ci commence un cran plus haut.")
      : last?.retestResult === "worse"
        ? t("Moins à l'aise qu'en semaine 1 au dernier programme : celui-ci reprend plus simple, pour consolider.")
        : null;
  return note ? { ...picked, reason: `${picked.reason} ${note}` } : picked;
}

function pickNextBlock(input: {
  sessions: readonly CoachSessionInput[];
  /** Blocs d'objectif déjà faits sur ce cheval, du plus ancien au plus récent. */
  blocks: readonly ProgramBlock[];
  grounds?: Grounds;
  /** Axes possibles pour ce cheval (coach/program.ts, possibleFocuses) ; absent = tous. */
  possible?: readonly ProgramFocus[];
  /** Séances voulues par semaine. */
  target: number;
  now: Date;
  /** « Comment c'était ? » (today/sessionFeel.ts). */
  feels?: readonly { date: Date; feel: SessionFeel }[];
}): NextBlock {
  const { sessions, blocks, grounds, possible, target, now } = input;
  const trend = feelTrend(input.feels, now);
  const number = blocks.length + 1;
  const last = blocks[blocks.length - 1] ?? null;
  const ago = (s: CoachSessionInput) => (now.getTime() - s.date.getTime()) / DAY;
  const worked = sessions.filter((s) => s.completed && s.activityType !== "repos" && ago(s) >= 0);

  // Rythme : trop peu de séances ces 4 dernières semaines → on remet le rythme d'abord.
  const lastMonth = worked.filter((s) => ago(s) <= 28).length;
  if (lastMonth / 4 < target * 0.5 && last?.kind !== "fitness") {
    return { kind: "fitness", number, reason: t("Ces 4 dernières semaines, tu as monté moins que prévu : on remet d'abord le rythme.") };
  }

  const allowed = ROTATION.filter(
    (f) =>
      (!possible || possible.includes(f)) &&
      (f === "obstacles" ? grounds?.poles !== false || grounds?.jumps !== false : f === "outdoor" ? grounds?.trails !== false : true)
  );
  const lastFocus = last?.kind === "focus" ? (last.focus ?? null) : null;
  const lastRotation = ROTATION.find((f) => f === lastFocus) ?? null;
  const choices = allowed.length > 1 ? allowed.filter((f) => f !== lastFocus) : allowed;
  const count = (f: RotationFocus) => worked.filter((s) => ago(s) <= 56 && axisOf(s.activityType) === f).length;
  // Égalité : on prend l'axe qui suit celui du dernier bloc.
  const order = (f: RotationFocus) => (ROTATION.indexOf(f) - (lastRotation ? ROTATION.indexOf(lastRotation) : -1) + ROTATION.length) % ROTATION.length;
  // Tout paraît facile : l'axe le plus exigeant encore possible (les obstacles).
  const demanding = trend === "easy" && choices.includes("obstacles") ? "obstacles" : null;
  const focus: ProgramFocus = demanding ?? [...choices].sort((a, b) => count(a) - count(b) || order(a) - order(b))[0] ?? "flat";

  if (demanding) {
    return { kind: "focus", focus, number, reason: t("Tes dernières séances t'ont paru faciles : on vise plus exigeant, {focus}.", { focus: FOCUS_LABEL(focus) }) };
  }
  const base = lastFocus
    ? t("Le dernier programme portait sur {last}, on change d'axe. Le moins travaillé ces 8 dernières semaines : {focus}.", { last: FOCUS_LABEL(lastFocus), focus: FOCUS_LABEL(focus) })
    : t("Ce que tu as le moins travaillé ces 8 dernières semaines : {focus}.", { focus: FOCUS_LABEL(focus) });
  const reason = trend === "hard" ? `${base} ${t("Tes dernières séances t'ont paru dures : les séances gardent leur durée.")}` : base;
  return { kind: "focus", focus, number, reason };
}
