import { t } from "@/i18n";
import { remainingFor, type Milestone } from "@/horses/milestones";

/** « Prochain : 25 séances, plus que 15 » — l'objectif suivant, déjà commencé. */
export function nextGoalText(next: Pick<Milestone, "title" | "current" | "target">): string {
  const left = remainingFor(next);
  return left === 1
    ? t("prochain : {title}, plus qu'un", { title: next.title.toLowerCase() })
    : t("prochain : {title}, plus que {n}", { title: next.title.toLowerCase(), n: left });
}
