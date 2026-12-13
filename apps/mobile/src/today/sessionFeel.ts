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
/** « Et {cheval}, après la séance ? » (audit du 2026-12-13) : 2e toucher. */
export type HorseAfter = "fit" | "stiff" | "tired" | "lame";
export const HORSE_AFTER: readonly HorseAfter[] = ["fit", "stiff", "tired", "lame"];
export type FeelRecord = { day: string; feel?: SessionFeel; horse?: HorseAfter };
export type FeelMap = Record<string, FeelRecord[]>;

/** Au-delà, un ressenti ne dit plus rien de la séance suivante. */
export const FEEL_VALID_DAYS = 10;
const KEEP = 20;

export function withFeel(map: FeelMap, horseId: string, feel: SessionFeel, now: Date = new Date()): FeelMap {
  const day = isoDate(now);
  const prev = (map[horseId] ?? []).find((r) => r.day === day);
  const list = (map[horseId] ?? []).filter((r) => r.day !== day);
  return { ...map, [horseId]: [...list, { ...prev, day, feel }].slice(-KEEP) };
}

/** L'état du cheval après la séance du jour, gardé avec le ressenti du jour. */
export function withHorseAfter(map: FeelMap, horseId: string, horse: HorseAfter, now: Date = new Date()): FeelMap {
  const day = isoDate(now);
  const prev = (map[horseId] ?? []).find((r) => r.day === day);
  const list = (map[horseId] ?? []).filter((r) => r.day !== day);
  return { ...map, [horseId]: [...list, { ...prev, day, horse }].slice(-KEEP) };
}

/** Relit les états « après la séance » (valeurs inconnues écartées). */
export function horseAfterOf(map: FeelMap | null | undefined, horseId: string): { date: Date; state: HorseAfter }[] {
  const list = map && typeof map === "object" && Array.isArray(map[horseId]) ? map[horseId] : [];
  return list
    .filter((r) => r && r.horse && HORSE_AFTER.includes(r.horse) && /^\d{4}-\d{2}-\d{2}$/.test(r.day))
    .map((r) => {
      const [y, m, d] = r.day.split("-").map(Number);
      return { date: new Date(y, m - 1, d), state: r.horse as HorseAfter };
    });
}

/** « Il boite » après une séance vaut 3 jours (sauf « En forme » noté depuis) ;
 * raide ou fatigué, seulement le lendemain. */
export const AFTER_LAME_DAYS = 3;

/**
 * Ce que l'état du cheval après une séance dit du jour `target` : le dernier
 * noté avant ce jour. Pas pour le jour même (c'est le « Comment va … » du
 * matin qui compte alors). Pur, testé.
 */
export function horseAfterForNext(list: readonly { date: Date; state: HorseAfter }[], target: Date): { state: Exclude<HorseAfter, "fit">; daysAgo: number } | null {
  const day = startOfDay(target);
  const last = [...list].filter((x) => dayDiff(x.date, day) > 0).sort((a, b) => b.date.getTime() - a.date.getTime())[0];
  if (!last || last.state === "fit") return null;
  const daysAgo = dayDiff(last.date, day);
  if (last.state === "lame") return daysAgo <= AFTER_LAME_DAYS ? { state: "lame", daysAgo } : null;
  return daysAgo === 1 ? { state: last.state, daysAgo } : null;
}

/** Relit ce qui a été écrit (valeurs inconnues écartées). */
export function feelsOf(map: FeelMap | null | undefined, horseId: string): { date: Date; feel: SessionFeel }[] {
  const list = map && typeof map === "object" && Array.isArray(map[horseId]) ? map[horseId] : [];
  return list
    .filter((r) => r && !!r.feel && SESSION_FEELS.includes(r.feel) && /^\d{4}-\d{2}-\d{2}$/.test(r.day))
    .map((r) => {
      const [y, m, d] = r.day.split("-").map(Number);
      return { date: new Date(y, m - 1, d), feel: r.feel as SessionFeel };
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

/**
 * Après « C'est fait » (planning, rappel, Accueil) : la carte de récompense
 * pose aussi « Comment c'était ? », seulement pour une vraie séance faite
 * aujourd'hui (pas un repos) et si le ressenti du jour n'est pas déjà donné
 * (fin de séance guidée). Un toucher, facultatif.
 */
export function askFeelAfterSave(input: {
  kind: string;
  feels: readonly { date: Date; feel: SessionFeel }[];
  sessions: readonly { date: Date; completed: boolean; activityType: string; horseId: string | null }[];
  horseId: string;
  now: Date;
}): boolean {
  if (input.kind !== "session") return false;
  if (input.feels.some((f) => dayDiff(f.date, input.now) === 0)) return false;
  return input.sessions.some((s) => s.horseId === input.horseId && s.completed && s.activityType !== "repos" && dayDiff(s.date, input.now) === 0);
}

/** Fenêtre de la tendance : la durée d'un bloc. */
export const FEEL_TREND_DAYS = 42;

/**
 * La tendance des ressentis sur les 6 dernières semaines (au moins 2) :
 * « hard » si la moitié au moins étaient « Dur » → le bloc suivant garde la
 * durée du précédent (pas de minutes en plus) ; « easy » si la moitié au
 * moins étaient « Facile » et aucun « Dur » → le bloc suivant vise l'axe le
 * plus exigeant possible. Sinon null.
 */
export function feelTrend(feels: readonly { date: Date; feel: SessionFeel }[] | undefined, now: Date): "hard" | "easy" | null {
  const recent = (feels ?? []).filter((f) => {
    const d = dayDiff(f.date, now);
    return d >= 0 && d <= FEEL_TREND_DAYS;
  });
  if (recent.length < 2) return null;
  const hard = recent.filter((f) => f.feel === "hard").length;
  const easy = recent.filter((f) => f.feel === "easy").length;
  if (hard * 2 >= recent.length) return "hard";
  if (easy * 2 >= recent.length && hard === 0) return "easy";
  return null;
}
