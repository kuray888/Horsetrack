import type { YearReview } from "@/review/yearReview";
import type { ExpenseCategory } from "@/agenda/store";

/**
 * « Ton année avec {cheval} » en story (Wrapped, décision du 2026-11-29,
 * 1.3.2) : la liste des écrans à montrer, dans l'ordre, à partir du bilan
 * de l'année (review/yearReview.ts). Logique pure, testée (wrapped.test.ts).
 *
 * Règles :
 * - Uniquement des faits enregistrés : un écran dont le chiffre vaut zéro
 *   n'apparaît pas (jamais « 0 km »), et on ne compare à l'année d'avant
 *   que si elle a des séances ET que la comparaison est favorable.
 * - Gratuit pour tous, et partageable. Le budget détaillé et la
 *   comparaison avec l'année d'avant sont Premium (aperçu flouté).
 * - Le budget n'apparaît qu'à qui a le droit de voir les dépenses du
 *   cheval (propriétaire, gérant : `manage_expenses`), jamais à un
 *   collaborateur.
 */

export type WrappedSlideId = "cover" | "rides" | "distance" | "month" | "streak" | "photo" | "care" | "budget" | "compare" | "end";

export type WrappedSlide =
  | { id: "cover" }
  | { id: "rides"; sessions: number; hours: number }
  | { id: "distance"; km: number }
  | { id: "month"; month: number | null; activity: YearReview["favoriteActivity"] }
  | { id: "streak"; weeks: number }
  | { id: "photo"; uri: string; fromJournal: boolean }
  | { id: "care"; care: number; shows: number; results: string[] }
  | { id: "budget"; total: number; top: { category: ExpenseCategory; amount: number }[]; premium: true }
  | { id: "compare"; previousYear: number; moreSessions: number; moreHours: number; premium: true }
  | { id: "end" };

type JournalPhoto = { horseId: string | null; date: Date; photoUri: string | null; mood?: string | null };
type ExpenseLike = { horseId: string | null; date: Date; amount: number; category: ExpenseCategory };

/** Photo de l'année : la plus récente des photos du journal notées « super »
 * ou « bien », sinon la plus récente tout court, sinon la photo du cheval. */
export function photoOfTheYear(
  horseId: string,
  journal: JournalPhoto[],
  year: number,
  horsePhoto: string | null,
  now: Date = new Date()
): { uri: string; fromJournal: boolean } | null {
  const photos = journal
    .filter((j) => j.horseId === horseId && !!j.photoUri && j.date.getFullYear() === year && j.date <= now)
    .sort((a, b) => b.date.getTime() - a.date.getTime());
  const happy = photos.find((j) => j.mood === "great" || j.mood === "good");
  const pick = happy ?? photos[0];
  if (pick?.photoUri) return { uri: pick.photoUri, fromJournal: true };
  return horsePhoto ? { uri: horsePhoto, fromJournal: false } : null;
}

/** Dépenses de l'année pour ce cheval : total et 3 premiers postes. */
export function yearBudget(
  horseId: string,
  expenses: ExpenseLike[],
  year: number,
  now: Date = new Date()
): { total: number; top: { category: ExpenseCategory; amount: number }[] } {
  const byCategory = new Map<ExpenseCategory, number>();
  let cents = 0;
  for (const e of expenses) {
    if (e.horseId !== horseId || e.date.getFullYear() !== year || e.date > now) continue;
    const c = Math.round(e.amount * 100);
    cents += c;
    byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + c);
  }
  const top = [...byCategory.entries()]
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([category, c]) => ({ category, amount: c / 100 }));
  return { total: cents / 100, top };
}

export function wrappedSlides(input: {
  review: YearReview;
  previous: YearReview | null;
  photo: { uri: string; fromJournal: boolean } | null;
  budget: { total: number; top: { category: ExpenseCategory; amount: number }[] } | null;
}): WrappedSlide[] {
  const { review: r, previous: p, photo, budget } = input;
  const slides: WrappedSlide[] = [{ id: "cover" }];
  if (r.sessions > 0) slides.push({ id: "rides", sessions: r.sessions, hours: r.hours });
  if (r.km > 0) slides.push({ id: "distance", km: r.km });
  if (r.busiestMonth !== null || r.favoriteActivity) {
    slides.push({ id: "month", month: r.busiestMonth, activity: r.favoriteActivity });
  }
  if (r.bestStreakWeeks > 1) slides.push({ id: "streak", weeks: r.bestStreakWeeks });
  if (photo) slides.push({ id: "photo", ...photo });
  if (r.care > 0 || r.shows > 0) slides.push({ id: "care", care: r.care, shows: r.shows, results: r.showResults });
  if (budget && budget.total > 0) slides.push({ id: "budget", total: budget.total, top: budget.top, premium: true });
  if (p && p.sessions > 0 && r.sessions > p.sessions) {
    slides.push({
      id: "compare",
      previousYear: p.year,
      moreSessions: r.sessions - p.sessions,
      moreHours: Math.max(0, r.hours - p.hours),
      premium: true,
    });
  }
  slides.push({ id: "end" });
  return slides;
}

/** Index suivant / précédent, bornés (pas de boucle : la fin reste la fin). */
export function stepSlide(index: number, delta: 1 | -1, count: number): number {
  return Math.min(Math.max(index + delta, 0), Math.max(count - 1, 0));
}
