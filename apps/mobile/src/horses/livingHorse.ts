import { HEALTH_APPOINTMENT_TYPES, streakSummary } from "@/lib/progress";

/**
 * Cheval vivant (1.5.0, décision du 2026-11-30) : le cheval de l'utilisateur,
 * dans SA robe, avec une humeur qui suit ce qu'on a fait pour lui cette
 * semaine. Le rendez-vous quotidien : ouvrir l'app pour voir comment il va.
 * Logique pure, testée (livingHorse.test.ts).
 *
 * Règles (jamais culpabilisant, cf. docs/plan-retention-revenus-2027.md) :
 * - Aucune humeur triste, aucune jauge qui baisse. La plus « basse » est
 *   « il t'attend » : il regarde vers toi, c'est une invitation.
 * - Le repos est une bonne chose : un jour de repos donne « calme ».
 * - Tout compte : séance faite (repos compris), soin passé, souvenir du
 *   journal. Sur un cheval partagé, l'activité de toute l'équipe compte (les
 *   données synchronisées du cheval).
 * - Un cheval ajouté il y a moins de 7 jours n'est jamais « il t'attend ».
 */

export type HorseMood = "rayonnant" | "content" | "calme" | "attend";

/** Robes dessinées. Les robes à motifs prennent la plus proche en attendant
 * leurs dessins (pie → alezan, gris pommelé/rouan/aubère → gris). */
export type CoatArt = "bai" | "bai_brun" | "alezan" | "noir" | "gris" | "isabelle" | "palomino";

type SessionLike = { horseId: string | null; date: Date; completed: boolean; activityType: string; durationMinutes: number | null };
type AppointmentLike = { horseId: string | null; date: Date; type: string };
type JournalLike = { horseId: string | null; date: Date };

const DAY_MS = 86_400_000;
/** Série (en semaines) à partir de laquelle le cheval est « rayonnant ». */
export const RADIANT_STREAK_WEEKS = 3;
/** Jours sans rien à partir desquels il « t'attend ». */
export const WAITING_AFTER_DAYS = 5;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export type MoodResult = {
  mood: HorseMood;
  /** Série de semaines en cours (pour le texte). */
  streakWeeks: number;
  /** Jours depuis la dernière activité (null : jamais). */
  daysSinceActivity: number | null;
};

export function horseMood(input: {
  horseId: string;
  horseCreatedAt: Date | null;
  sessions: SessionLike[];
  appointments: AppointmentLike[];
  journal: JournalLike[];
  now?: Date;
}): MoodResult {
  const now = input.now ?? new Date();
  const today = startOfDay(now);
  const id = input.horseId;

  const done = input.sessions.filter((s) => s.horseId === id && s.completed && s.date <= now);
  const care = input.appointments.filter((a) => a.horseId === id && HEALTH_APPOINTMENT_TYPES.has(a.type) && a.date <= now);
  const memories = input.journal.filter((j) => j.horseId === id && j.date <= now);

  const lastDay = Math.max(
    -Infinity,
    ...done.map((s) => startOfDay(s.date)),
    ...care.map((a) => startOfDay(a.date)),
    ...memories.map((j) => startOfDay(j.date))
  );
  const daysSinceActivity = Number.isFinite(lastDay) ? Math.round((today - lastDay) / DAY_MS) : null;
  const streakWeeks = streakSummary({ horseId: id, sessions: input.sessions, appointments: input.appointments, journal: input.journal, now }).current;

  // Repos déclaré aujourd'hui ou hier : il se repose, c'est bien.
  const restedRecently = done.some((s) => s.activityType === "repos" && today - startOfDay(s.date) <= DAY_MS);
  const workedRecently = done.some((s) => s.activityType !== "repos" && today - startOfDay(s.date) <= DAY_MS);
  const isNew = !!input.horseCreatedAt && today - startOfDay(input.horseCreatedAt) < 7 * DAY_MS;

  let mood: HorseMood;
  if (streakWeeks >= RADIANT_STREAK_WEEKS && daysSinceActivity !== null && daysSinceActivity <= 2) mood = "rayonnant";
  else if (restedRecently && !workedRecently) mood = "calme";
  else if (daysSinceActivity !== null && daysSinceActivity <= 2) mood = "content";
  else if (daysSinceActivity === null ? !isNew : daysSinceActivity >= WAITING_AFTER_DAYS && !isNew) mood = "attend";
  else mood = "calme";

  return { mood, streakWeeks, daysSinceActivity };
}

/** Robe saisie (champ libre `coat`, cf. HORSE_COATS) → dessin. */
export function coatArt(coat: string | null | undefined): CoatArt {
  const c = (coat ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
  if (!c) return "bai";
  if (c.includes("palomino")) return "palomino";
  if (c.includes("isabelle") || c.includes("louvet") || c.includes("dun")) return "isabelle";
  if (c.includes("noir") || c.includes("black")) return "noir";
  if (c.includes("gris") || c.includes("grey") || c.includes("gray") || c.includes("blanc") || c.includes("rouan") || c.includes("aubere")) return "gris";
  if (c.includes("alezan") || c.includes("chestnut") || c.includes("pie") || c.includes("piebald") || c.includes("skewbald")) return "alezan";
  if (c.includes("brun") || c.includes("fonce") || c.includes("dark")) return "bai_brun";
  return "bai";
}
