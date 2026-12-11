import { streakSummary, type StreakInput } from "@/lib/progress";
import { isRestActivity, type ActivityType } from "@/agenda/activityKinds";
import { t as tr } from "@/i18n";
import { seasonRosette } from "@/progress/seasonRosette";
import { blockEnd, blockSummary } from "@/coach/programBlock";
import type { ProgramBlock } from "@/coach/programHistory";

/**
 * Badges du couple cavalier-cheval — logique pure, testable.
 *
 * Volontairement PAS de points ni de niveau gagnés en utilisant l'app : on
 * récompenserait la saisie plutôt que l'équitation, et une série à tenir
 * pousserait à monter un cheval qui a besoin de repos. Les badges célèbrent
 * des faits réels (heures de travail, régularité, concours, soins), et
 * aucun ne se perd : la meilleure série compte, pas la série en cours.
 */

type SessionLike = {
  horseId: string | null;
  date: Date;
  completed: boolean;
  durationMinutes: number | null;
  activityType?: ActivityType;
  /** Heure prévue « HH:MM » (badge secret « Aux aurores »). */
  time?: string;
  ride?: { distanceMeters: number; gps: boolean } | null;
};
type AppointmentLike = { horseId: string | null; date: Date; type: string };
type JournalLike = { horseId: string | null; date?: Date; photoUri?: string | null; weather?: { code: number } | null };

/** Dessin du badge (assets/badges, une seule couleur, teinté par le thème). */
export type BadgeArt = "sessions" | "hours" | "streak_4" | "streak_12" | "streak_52" | "competition" | "care" | "photos" | "together" | "rest";

export type MilestoneInput = {
  horseId: string;
  sessions: SessionLike[];
  appointments?: AppointmentLike[];
  journal?: JournalLike[];
  /** Blocs de programme (coach/programHistory.ts), synchronisés avec le compte. */
  programBlocks?: readonly ProgramBlock[];
  now?: Date;
};

export type Milestone = {
  id: string;
  title: string;
  /** Pour le texte partagé (message), pas pour l'interface. */
  emoji: string;
  /** Icône affichée dans l'app (jeu d'icônes du thème, jamais un emoji). */
  icon: string;
  /** Dessin du badge quand il existe ; sinon l'icône. */
  art: BadgeArt | null;
  /** Badge secret : ni titre ni progression tant qu'il n'est pas obtenu. */
  secret: boolean;
  unlocked: boolean;
  /** Avancement vers le seuil, pour afficher le prochain badge. */
  current: number;
  target: number;
  /** Métal de l'anneau du badge : 1 bronze, 2 argent, 3 or (cf. theme/medals),
   * selon sa place dans sa famille ; 0 pour un secret (une surprise, pas un
   * niveau). */
  tier: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Meilleure série de semaines (cf. lib/progress.ts streakSummary : séances,
 * repos, soins et souvenirs comptent, fer porte-bonheur compris). */
export function bestWeeklyStreak(
  sessions: SessionLike[],
  horseId: string,
  now: Date = new Date(),
  extra: Pick<StreakInput, "appointments" | "journal"> = {}
): number {
  return streakSummary({ horseId, sessions, now, ...extra }).best;
}

const HEALTH_TYPES = new Set(["veto", "osteo", "masseur", "marechal", "dentiste", "vaccination", "vermifuge", "traitement"]);

/** Blocs de programme menés au bout (décision du 2026-12-11) : finis, et
 * actifs au moins une semaine sur deux — jamais un badge pour un bloc laissé
 * de côté. */
export function completedProgramBlocks(blocks: readonly ProgramBlock[], horseId: string, sessions: SessionLike[], now: Date): number {
  const own = sessions
    .filter((s) => s.horseId === horseId)
    .map((s) => ({ date: s.date, activityType: s.activityType ?? "dressage", durationMinutes: s.durationMinutes, intensity: null, completed: s.completed }));
  return blocks.filter((b) => {
    if (b.horseId !== horseId || b.status === "abandoned" || (b.kind !== "fitness" && b.kind !== "focus")) return false;
    if (blockEnd(b).getTime() > now.getTime()) return false;
    const sum = blockSummary(b, own);
    return sum.activeWeeks * 2 >= sum.totalWeeks;
  }).length;
}

export function computeMilestones({ horseId, sessions, appointments = [], journal = [], programBlocks = [], now = new Date() }: MilestoneInput): Milestone[] {
  const done = sessions.filter((s) => s.horseId === horseId && s.completed && s.date.getTime() <= now.getTime());
  const hours = Math.floor(done.reduce((n, s) => n + (s.durationMinutes ?? 0), 0) / 60);
  const streak = bestWeeklyStreak(sessions, horseId, now, {
    appointments,
    journal: journal.filter((j): j is JournalLike & { date: Date } => !!j.date),
  });
  const pastAppointments = appointments.filter((a) => a.horseId === horseId && a.date.getTime() <= now.getTime());
  const competitions = pastAppointments.filter((a) => a.type === "concours").length;
  const careVisits = pastAppointments.filter((a) => HEALTH_TYPES.has(a.type)).length;
  const memories = journal.filter((j) => j.horseId === horseId).length;
  const firstDate = [...done.map((s) => s.date.getTime()), ...pastAppointments.map((a) => a.date.getTime())].reduce(
    (min, t) => Math.min(min, t),
    Infinity
  );
  const daysTogether = Number.isFinite(firstDate) ? Math.floor((now.getTime() - firstDate) / DAY_MS) : 0;
  const km = Math.floor(done.reduce((n, s) => n + (s.ride?.gps ? s.ride.distanceMeters : 0), 0) / 1000);
  const ownJournal = journal.filter((j) => j.horseId === horseId && (!j.date || j.date.getTime() <= now.getTime()));
  const photos = ownJournal.filter((j) => !!j.photoUri).length;
  const restDays = done.filter((s) => s.activityType && isRestActivity(s.activityType)).length;
  // Secrets : de petits faits réels, jamais une incitation (pas de « monte
  // la nuit »). Noël : quelque chose fait pour le cheval le 24 ou le 25 déc.
  const isChristmas = (d: Date) => d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25);
  const christmas = done.some((s) => isChristmas(s.date)) || ownJournal.some((j) => !!j.date && isChristmas(j.date));
  // Codes WMO de pluie, bruine ou orage (cf. lib/weather.ts).
  const RAIN = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);
  const rain = ownJournal.some((j) => !!j.weather && RAIN.has(j.weather.code));
  const dawn = done.some((s) => !!s.time && !(s.activityType && isRestActivity(s.activityType)) && s.time < "07:00" && s.time >= "04:00");

  // Rosette de la saison (cf. progress/seasonRosette.ts) : la meilleure
  // saison compte, en cours ou passée — un palier atteint reste acquis.
  const rosette = seasonRosette({
    horseId,
    sessions: sessions.map((s) => ({ ...s, activityType: s.activityType ?? "dressage" })),
    appointments,
    journal: journal.filter((j): j is JournalLike & { date: Date } => !!j.date),
    now,
  });
  const bestSeason = Math.max(rosette.ribbons.length, ...rosette.past.map((p) => p.ribbons));
  const programs = completedProgramBlocks(programBlocks, horseId, sessions, now);

  const m = (id: string, title: string, emoji: string, icon: string, current: number, target: number, art: BadgeArt | null = null, secret = false): Milestone => ({
    id,
    title,
    emoji,
    icon,
    art,
    secret,
    current: Math.min(current, target),
    target,
    unlocked: current >= target,
    tier: 0,
  });

  return withTiers([
    m("sessions-1", tr("Première séance"), "🐴", "horse-variant", done.length, 1, "sessions"),
    m("sessions-10", tr("10 séances"), "⭐", "star-outline", done.length, 10, "sessions"),
    m("sessions-25", tr("25 séances"), "⭐", "star-outline", done.length, 25, "sessions"),
    m("sessions-50", tr("50 séances"), "🌟", "star-shooting-outline", done.length, 50, "sessions"),
    m("sessions-100", tr("100 séances"), "🏆", "trophy-outline", done.length, 100, "sessions"),
    m("hours-10", tr("10 heures de travail"), "⏱️", "timer-outline", hours, 10, "hours"),
    m("hours-25", tr("25 heures de travail"), "⏱️", "timer-outline", hours, 25, "hours"),
    m("hours-50", tr("50 heures de travail"), "💪", "arm-flex-outline", hours, 50, "hours"),
    m("hours-100", tr("100 heures de travail"), "🥇", "medal-outline", hours, 100, "hours"),
    m("km-100", tr("100 km parcourus"), "🗺️", "map-marker-distance", km, 100),
    m("streak-4", tr("4 semaines d'affilée"), "🔥", "fire", streak, 4, "streak_4"),
    m("streak-8", tr("8 semaines d'affilée"), "🔥", "fire", streak, 8, "streak_4"),
    m("streak-12", tr("12 semaines d'affilée"), "🔥", "fire", streak, 12, "streak_12"),
    m("streak-52", tr("Un an sans interruption"), "🔥", "fire", streak, 52, "streak_52"),
    m("rosette-4", tr("Flot de bronze"), "🎗️", "medal-outline", bestSeason, 4),
    m("rosette-8", tr("Flot d'argent"), "🎗️", "medal-outline", bestSeason, 8),
    m("rosette-12", tr("Flot d'or"), "🎗️", "medal", bestSeason, 12),
    m("program-1", tr("Premier programme mené au bout"), "📅", "calendar-check", programs, 1),
    m("program-3", tr("3 programmes menés au bout"), "📅", "calendar-star", programs, 3),
    m("rest-3", tr("3 jours de repos"), "🌙", "weather-night", restDays, 3, "rest"),
    m("rest-10", tr("10 jours de repos"), "🌙", "weather-night", restDays, 10, "rest"),
    m("competition-1", tr("Premier concours"), "🎖️", "medal", competitions, 1, "competition"),
    m("competition-10", tr("10 concours"), "🏅", "trophy-award", competitions, 10, "competition"),
    m("care-1", tr("Premier soin suivi"), "🩺", "stethoscope", careVisits, 1, "care"),
    m("care-5", tr("5 soins suivis"), "🩺", "stethoscope", careVisits, 5, "care"),
    m("journal-1", tr("Premier souvenir"), "📖", "book-open-variant", memories, 1),
    m("journal-10", tr("10 souvenirs"), "📖", "book-open-variant", memories, 10),
    m("photos-30", tr("30 photos"), "📸", "camera-outline", photos, 30, "photos"),
    m("together-365", tr("1 an de suivi ensemble"), "🎂", "cake-variant-outline", daysTogether, 365, "together"),
    m("secret-christmas", tr("Noël à l'écurie"), "🎄", "pine-tree", christmas ? 1 : 0, 1, null, true),
    m("secret-rain", tr("Même sous la pluie"), "🌧️", "weather-pouring", rain ? 1 : 0, 1, null, true),
    m("secret-dawn", tr("Aux aurores"), "🌅", "weather-sunset-up", dawn ? 1 : 0, 1, null, true),
  ]);
}

/** Métal de chaque badge : les paliers d'une famille s'étalent du bronze à
 * l'or (5 paliers : bronze, argent, argent, or, or ; 2 : bronze puis or) ; un
 * badge seul de sa famille est son sommet, donc en or. */
function withTiers(list: Milestone[]): Milestone[] {
  const families = new Map<string, Milestone[]>();
  for (const x of list) {
    if (x.secret) continue;
    const f = familyOf(x);
    families.set(f, [...(families.get(f) ?? []), x]);
  }
  return list.map((x) => {
    if (x.secret) return x;
    const family = families.get(familyOf(x)) ?? [x];
    const n = family.length;
    const i = family.indexOf(x);
    return { ...x, tier: n === 1 ? 3 : 1 + Math.round((2 * i) / (n - 1)) };
  });
}

/** Badges débloqués par un changement (ex. une séance cochée). */
export function newlyUnlocked(before: Milestone[], after: Milestone[]): Milestone[] {
  const was = new Set(before.filter((x) => x.unlocked).map((x) => x.id));
  return after.filter((x) => x.unlocked && !was.has(x.id));
}

/** Badges obtenus à montrer : le plus haut palier de chaque famille
 * (« 50 séances » plutôt que 1, 10 et 50), le plus récent palier en premier
 * dans l'ordre de la liste. Le compteur, lui, compte tout. */
export function topTierPerFamily(unlocked: Milestone[]): Milestone[] {
  const byFamily = new Map<string, Milestone>();
  for (const m of unlocked) {
    byFamily.set(familyOf(m), m);
  }
  return [...byFamily.values()];
}

/** Famille d'un badge (« sessions-25 » → « sessions ») ; un secret est seul. */
export function familyOf(m: Pick<Milestone, "id" | "secret">): string {
  return m.secret ? m.id : m.id.replace(/-\d+$/, "");
}

/** Objectif qui s'enchaîne juste après un badge (effet « goal gradient ») : le
 * palier suivant de la même famille, déjà commencé (« 25 séances : 10/25 »),
 * sinon le prochain badge le plus proche. */
export function nextAfter(milestones: Milestone[], unlocked: Pick<Milestone, "id" | "secret">): Milestone | null {
  if (!unlocked.secret) {
    const family = familyOf(unlocked);
    const sameFamily = milestones.find((x) => !x.unlocked && !x.secret && familyOf(x) === family);
    if (sameFamily) return sameFamily;
  }
  return nextMilestone(milestones);
}

/** Jours, séances… qu'il reste pour un badge. */
export function remainingFor(m: Pick<Milestone, "current" | "target">): number {
  return Math.max(0, m.target - m.current);
}

/** Prochain badge à portée : le moins éloigné en proportion. */
export function nextMilestone(milestones: Milestone[]): Milestone | null {
  // Un secret ne se vise pas : il se découvre.
  const locked = milestones.filter((x) => !x.unlocked && !x.secret);
  if (locked.length === 0) return null;
  return locked.reduce((best, x) => (x.current / x.target > best.current / best.target ? x : best));
}
