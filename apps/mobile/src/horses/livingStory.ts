import { t } from "@/i18n";
import type { MoodResult } from "@/horses/livingHorse";
import { GESTURE_KINDS, type GestureKind, type GestureLog } from "@/horses/gestures";

/**
 * Écran « Mon cheval » (1.4.0) — logique pure, testée : pourquoi le cheval est
 * de cette humeur (la mécanique dite simplement, jamais un reproche), et les
 * gestes du mois.
 */
export type MoodReason = { key: string; icon: "calendar-check" | "fire" | "horseshoe" | "hand-heart" | "sprout"; text: string };

export function whyMood(r: Pick<MoodResult, "daysSinceActivity" | "streakWeeks" | "gestureToday" | "jokerHolding">): MoodReason[] {
  const out: MoodReason[] = [];
  if (r.daysSinceActivity === null) out.push({ key: "start", icon: "sprout", text: t("Votre histoire commence : une première séance ou un soin, et l'humeur suit.") });
  else if (r.daysSinceActivity === 0) out.push({ key: "last", icon: "calendar-check", text: t("Quelque chose de noté aujourd'hui.") });
  else if (r.daysSinceActivity === 1) out.push({ key: "last", icon: "calendar-check", text: t("Dernière activité notée hier.") });
  else out.push({ key: "last", icon: "calendar-check", text: t("Dernière activité notée il y a {n} jours.", { n: r.daysSinceActivity }) });

  if (r.streakWeeks >= 2) out.push({ key: "streak", icon: "fire", text: t("{n} semaines d'affilée ensemble.", { n: r.streakWeeks }) });
  if (r.jokerHolding) out.push({ key: "joker", icon: "horseshoe", text: t("Un fer porte-bonheur garde votre série cette semaine.") });
  out.push(
    r.gestureToday
      ? { key: "gesture", icon: "hand-heart", text: t("Geste du jour fait : il compte pour l'humeur.") }
      : { key: "gesture", icon: "hand-heart", text: t("Un geste du jour (carotte, pansage, câlin) lui fait plaisir.") }
  );
  return out;
}

/** Gestes de ce mois-ci pour un cheval, par type. */
export function gesturesThisMonth(log: GestureLog, horseId: string, now: Date): Record<GestureKind, number> {
  const counts = Object.fromEntries(GESTURE_KINDS.map((k) => [k, 0])) as Record<GestureKind, number>;
  for (const g of log[horseId] ?? []) {
    const d = new Date(g.at);
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) counts[g.kind] += 1;
  }
  return counts;
}
