import type { SessionType } from "@/lib/sessionContent";
import type { BlockWeekNow } from "@/coach/programBlock";

/**
 * Le gros bouton de l'Accueil (décision du 2026-12-12 : un écran, une
 * question, une action) : « Qu'est-ce que je fais aujourd'hui avec … ? ».
 * Seulement quand il y a une séance AUJOURD'HUI (prévue au planning, ou la
 * séance du jour du programme en cours) ; sinon l'Accueil garde la carte
 * « Ton coach » (prochaine séance, programme). Le bouton ne mène jamais à un
 * paywall : sans le détail Premium, il démarre la séance en direct (gratuite
 * pour tous). Pur, testé.
 */
export type HeroSession = { id: string; activityType: string; completed: boolean; date: Date; durationMinutes: number | null; cancelledAt?: Date | null };

/** Verdict des règles du jour sur la séance du programme (coach/programBlock.ts blockSessionCheck). */
export type HeroCheck = { status: "ok" } | { status: "skip"; reason: string } | { status: "lighter"; reason: string; maxDurationMin: number };

export type HomeHero =
  | {
      kind: "session";
      /** Séance du planning à démarrer ou cocher. */
      sessionId: string | null;
      /** Type de la séance du programme (sinon le type du planning). */
      programType: SessionType | null;
      durationMin: number | null;
      /** Exercices du programme : « Suivre pas à pas » si le détail est ouvert. */
      guidedIds: string[] | null;
      /** « Semaine X sur Y de son programme », si la séance en vient. */
      programWeek: { index: number; total: number } | null;
      /** La séance du programme est à alléger aujourd'hui (raison dite). */
      lighterReason: string | null;
    }
  | null;

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function homeHero(input: {
  /** Séances du cheval affiché (toutes dates). */
  sessions: readonly HeroSession[];
  /** Semaine du bloc en cours (actif), sinon null. */
  blockWeek: BlockWeekNow | null;
  /** Les règles du jour sur la séance du programme (gêne, boiterie, gel…). */
  check?: HeroCheck | null;
  /** Détail Premium (cavalier ou propriétaire du cheval). */
  detailUnlocked: boolean;
  now: Date;
}): HomeHero {
  const { now } = input;
  const planned = input.sessions
    .filter((s) => sameDay(s.date, now) && s.activityType !== "repos" && !s.cancelledAt)
    .sort((a, b) => Number(a.completed) - Number(b.completed));
  const todo = planned.find((s) => !s.completed) ?? null;
  // Une séance déjà faite aujourd'hui : rien de plus à pousser, la carte du coach reprend.
  if (!todo && planned.length > 0) return null;
  const dueToday = input.blockWeek?.next && sameDay(input.blockWeek.next.date, now) ? input.blockWeek.next : null;
  // « La photo ne fait jamais faire ce que la semaine refuserait » : une
  // séance du programme que les règles du jour interdisent n'est pas proposée.
  const next = dueToday && input.check?.status !== "skip" ? dueToday : null;
  if (!todo && !next) return null;
  const ids = next && next.exerciseIds.length > 0 && input.detailUnlocked ? next.exerciseIds : null;
  const lighter = next && input.check?.status === "lighter" ? input.check : null;
  const programMin = next ? (lighter ? Math.min(next.durationMin, lighter.maxDurationMin) : next.durationMin) : null;
  return {
    kind: "session",
    sessionId: todo?.id ?? null,
    programType: next?.type ?? null,
    durationMin: programMin ?? todo?.durationMinutes ?? null,
    guidedIds: ids,
    programWeek: next && input.blockWeek ? { index: input.blockWeek.index, total: input.blockWeek.total } : null,
    lighterReason: lighter?.reason ?? null,
  };
}
