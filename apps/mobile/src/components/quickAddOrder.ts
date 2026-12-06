/**
 * « + » trié selon l'usage (1.4.0) : dans « Enregistrer » et « Planifier »,
 * ce que la personne choisit le plus passe devant. Pour ne pas casser la
 * mémoire du geste, une option ne double une autre qu'avec une nette avance
 * (par paliers de 3 choix), l'ordre est figé pour tout le lancement (cf.
 * quickAddUsageStore.ts) et « Séance en direct » ne bouge jamais. Logique
 * pure, testée (quickAddOrder.test.ts).
 */
const STEP = 3;

export type QuickAddCounts = Partial<Record<string, number>>;

export function orderByUsage<T>(
  defaults: readonly T[],
  counts: QuickAddCounts,
  key: (item: T) => string = (item) => String(item)
): T[] {
  const tier = (v: T) => Math.floor((counts[key(v)] ?? 0) / STEP);
  return defaults
    .map((v, i) => ({ v, i }))
    .sort((a, b) => tier(b.v) - tier(a.v) || a.i - b.i)
    .map((x) => x.v);
}

export function withPick(counts: QuickAddCounts, option: string): QuickAddCounts {
  return { ...counts, [option]: (counts[option] ?? 0) + 1 };
}
