import type { CoachSessionInput } from "@/coach/facts";
import { blockProgress } from "@/coach/programBlock";
import { goalTitle } from "@/coach/programFocus";
import { toDate, type ProgramBlock } from "@/coach/programHistory";
import { isoDay } from "@/lib/dateFormat";
import { SESSION_META } from "@/lib/sessionContent";
import { t } from "@/i18n";

/**
 * Le bloc en cours pour le widget d'écran d'accueil « Son programme »
 * (targets/horsetrack-widget) : titre, semaine X sur Y, séances faites sur
 * prévues et la prochaine séance du bloc (jour « AAAA-MM-JJ », comparé au
 * jour réel par le widget). Null sans bloc en cours. Pur, testé.
 */
export type ProgramWidget = {
  title: string;
  week: number;
  totalWeeks: number;
  done: number;
  planned: number;
  nextDay: string | null;
  nextTitle: string | null;
};

export function programWidget(block: ProgramBlock | null, sessions: readonly CoachSessionInput[], horseName: string, now: Date): ProgramWidget | null {
  if (!block) return null;
  const p = blockProgress(block, sessions, now);
  if (p.ended) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Prochaine séance : aujourd'hui si elle n'est pas encore faite, sinon la suivante.
  const doneToday = sessions.some((s) => s.completed && s.activityType !== "repos" && isoDay(s.date) === isoDay(today));
  const next = (block.sessions ?? [])
    .filter((s) => toDate(s.date) > today || (s.date === isoDay(today) && !doneToday))
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const title =
    block.kind === "fitness" || block.kind === "focus"
      ? goalTitle(block.kind, block.focus, horseName)
      : block.kind === "competition"
        ? t("Préparer le concours")
        : t("Reprise du travail");
  return {
    title,
    week: p.week,
    totalWeeks: p.totalWeeks,
    done: p.done,
    planned: p.planned,
    nextDay: next?.date ?? null,
    nextTitle: next ? SESSION_META[next.type].title : null,
  };
}
