import { t } from "@/i18n";

/**
 * Évolution en photos (1.4.0, fiche du cheval) : les « photos du jour » du
 * journal, rangées par mois, et une comparaison avant / maintenant. Aucune
 * donnée de plus : c'est la valeur que les photos accumulées prennent avec le
 * temps (état, poil, musculature, sabots). Logique pure, testée
 * (photoTimeline.test.ts).
 */
type EntryLike = { id: string; horseId: string | null; date: Date; photoUri: string | null };
export type TimelinePhoto = { id: string; uri: string; date: Date };
export type PhotoMonth = { key: string; date: Date; photos: TimelinePhoto[] };

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

export function photoTimeline(horseId: string, entries: readonly EntryLike[]): { photos: TimelinePhoto[]; months: PhotoMonth[] } {
  const photos = entries
    .filter((e) => e.horseId === horseId && !!e.photoUri)
    .map((e) => ({ id: e.id, uri: e.photoUri as string, date: e.date }))
    .sort((a, b) => b.date.getTime() - a.date.getTime());
  const months: PhotoMonth[] = [];
  for (const p of photos) {
    const key = monthKey(p.date);
    const last = months[months.length - 1];
    if (last?.key === key) last.photos.push(p);
    else months.push({ key, date: new Date(p.date.getFullYear(), p.date.getMonth(), 1), photos: [p] });
  }
  return { photos, months };
}

/** « Avant » : la photo choisie, sinon la plus ancienne ; « maintenant » : la plus récente. */
export function comparisonPair(
  photos: readonly TimelinePhoto[],
  chosenId: string | null
): { before: TimelinePhoto; after: TimelinePhoto } | null {
  if (photos.length < 2) return null;
  const after = photos[0];
  const chosen = chosenId && chosenId !== after.id ? photos.find((p) => p.id === chosenId) : undefined;
  return { before: chosen ?? photos[photos.length - 1], after };
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function gapLabel(before: Date, after: Date): string {
  const days = Math.round((startOfDay(after) - startOfDay(before)) / 86_400_000);
  if (days <= 0) return t("Le même jour");
  let months = (after.getFullYear() - before.getFullYear()) * 12 + after.getMonth() - before.getMonth();
  if (after.getDate() < before.getDate()) months -= 1;
  if (months < 1) return days === 1 ? t("1 jour d'écart") : t("{n} jours d'écart", { n: days });
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return t("{n} mois d'écart", { n: months });
  const y = years === 1 ? t("1 an") : t("{n} ans", { n: years });
  return rest === 0 ? t("{y} d'écart", { y }) : t("{y} et {m} mois d'écart", { y, m: rest });
}
