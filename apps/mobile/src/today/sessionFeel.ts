// Petites fonctions de date en local : coach/facts.ts importe ce module.
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayDiff = (from: Date, to: Date) => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * « Comment c'était ? » (décision du 2026-12-11) : un toucher à la fin d'une
 * séance guidée (Facile, Bien, Dur), sur l'appareil seulement. Il ne vaut que
 * pour la séance SUIVANTE : « Dur » → la suivante plus douce (règle de
 * coach/constraints.ts), « Facile » → 5 min de plus (coach/suggestion.ts),
 * toujours dans les limites du jour. Jamais un reproche. Pur, testé.
 */
export type SessionFeel = "easy" | "right" | "hard";
export const SESSION_FEELS: readonly SessionFeel[] = ["easy", "right", "hard"];
export type FeelRecord = { day: string; feel: SessionFeel };
export type FeelMap = Record<string, FeelRecord[]>;

/** Au-delà, un ressenti ne dit plus rien de la séance suivante. */
export const FEEL_VALID_DAYS = 10;
const KEEP = 20;

export function withFeel(map: FeelMap, horseId: string, feel: SessionFeel, now: Date = new Date()): FeelMap {
  const day = isoDate(now);
  const list = (map[horseId] ?? []).filter((r) => r.day !== day);
  return { ...map, [horseId]: [...list, { day, feel }].slice(-KEEP) };
}

/** Relit ce qui a été écrit (valeurs inconnues écartées). */
export function feelsOf(map: FeelMap | null | undefined, horseId: string): { date: Date; feel: SessionFeel }[] {
  const list = map && typeof map === "object" && Array.isArray(map[horseId]) ? map[horseId] : [];
  return list
    .filter((r) => r && SESSION_FEELS.includes(r.feel) && /^\d{4}-\d{2}-\d{2}$/.test(r.day))
    .map((r) => {
      const [y, m, d] = r.day.split("-").map(Number);
      return { date: new Date(y, m - 1, d), feel: r.feel };
    });
}

/**
 * Le ressenti qui compte pour une séance le jour `target` : le dernier noté
 * avant ce jour, depuis moins de 10 jours, et seulement si aucune séance
 * (faite ou prévue) n'est entre les deux : sinon c'était déjà « la
 * suivante ». Seule la première séance d'un plan ou d'un bloc en tient compte.
 */
export function feelForNext(
  feels: readonly { date: Date; feel: SessionFeel }[],
  sessions: readonly { date: Date; activityType: string }[],
  target: Date
): { feel: SessionFeel; daysAgo: number } | null {
  const day = startOfDay(target);
  const last = [...feels].filter((f) => dayDiff(f.date, day) > 0).sort((a, b) => b.date.getTime() - a.date.getTime())[0];
  if (!last) return null;
  const daysAgo = dayDiff(last.date, day);
  if (daysAgo > FEEL_VALID_DAYS) return null;
  // Faite ou prévue : une séance entre les deux était déjà « la suivante ».
  // Sans les prévues, toutes les séances à venir d'un bloc étaient allégées.
  const between = sessions.some((s) => s.activityType !== "repos" && dayDiff(last.date, s.date) > 0 && dayDiff(s.date, day) > 0);
  return between ? null : { feel: last.feel, daysAgo };
}
