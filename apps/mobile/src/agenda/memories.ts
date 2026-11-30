/**
 * Souvenirs sur l'Accueil (cheval vivant, 1.5.0) : « Il y a un an, … » —
 * le rituel des photos de l'iPhone, avec les souvenirs du journal. Logique
 * pure, testée (memories.test.ts).
 *
 * - Anniversaires : 1 à 5 ans jour pour jour ; un mois, seulement avec photo.
 * - Visible 3 jours à partir de la date (on n'ouvre pas l'app tous les jours).
 * - Respecte le gratuit resserré : rien de plus ancien que ce que le journal
 *   affiche (cf. subscription/freeTier.ts), sauf cheval partagé.
 * - Une fois fermé, ce souvenir ne revient pas.
 */

export type MemoryEntry = { id: string; horseId: string | null; date: Date; photoUri: string | null; notes: string };
export type Memory<E extends MemoryEntry = MemoryEntry> = { entry: E; years: number; months: number };

/** Jours après la date pendant lesquels le souvenir reste proposé. */
const WINDOW_DAYS = 2;
const MAX_YEARS = 5;
const DAY_MS = 86_400_000;

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Même jour, `years` ans et `months` mois plus tôt (31 mars - 1 mois → 28/29 févr.). */
function shifted(now: Date, years: number, months: number): number {
  const y = now.getFullYear() - years;
  const m = now.getMonth() - months;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(now.getDate(), last)).getTime();
}

export function pickMemory<E extends MemoryEntry>(input: {
  journal: E[];
  /** Chevaux visibles ; `shared` : cheval partagé (jamais limité). */
  horses: { id: string; shared: boolean }[];
  /** Premier jour affiché par le journal (gratuit resserré), ou null. */
  cutoff: Date | null;
  dismissed: ReadonlySet<string>;
  now?: Date;
}): Memory<E> | null {
  const now = input.now ?? new Date();
  const horses = new Map(input.horses.map((h) => [h.id, h]));
  const limit = input.cutoff?.getTime() ?? null;
  const eligible = input.journal.filter((j) => {
    const h = j.horseId ? horses.get(j.horseId) : undefined;
    if (!h || input.dismissed.has(j.id)) return false;
    return limit === null || h.shared || j.date.getTime() >= limit;
  });
  const best = (list: E[]) => [...list].sort((a, b) => Number(!!b.photoUri) - Number(!!a.photoUri) || b.date.getTime() - a.date.getTime())[0];

  for (let years = 1; years <= MAX_YEARS; years++) {
    // Fenêtre : le souvenir du jour J s'affiche de J à J+2.
    const target = shifted(now, years, 0);
    const hits = eligible.filter((j) => {
      const d = dayStart(j.date);
      return d <= target && d >= target - WINDOW_DAYS * DAY_MS;
    });
    if (hits.length) return { entry: best(hits), years, months: 0 };
  }
  const monthTarget = shifted(now, 0, 1);
  const monthHits = eligible.filter((j) => {
    const d = dayStart(j.date);
    return !!j.photoUri && d <= monthTarget && d >= monthTarget - WINDOW_DAYS * DAY_MS;
  });
  return monthHits.length ? { entry: best(monthHits), years: 0, months: 1 } : null;
}
