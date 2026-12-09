import { allowedExercises, buildConstraints } from "@/coach/constraints";
import { buildCoachFacts, isoDate, type CoachContext } from "@/coach/facts";
import type { CoachSuggestion } from "@/coach/suggestion";
import type { WeekPlanDay } from "@/coach/weekPlan";

/**
 * Modifier sa semaine préparée (1.4.0) : déplacer une séance vers un jour
 * libre, remplacer un exercice. Les règles de sécurité restent celles du
 * code : un déplacement n'est proposé que vers un jour où ce type de séance
 * est autorisé (concours, gel, charge recalculés pour ce jour), un exercice
 * n'est remplacé que par un autre de la même séance et de la même phase,
 * autorisé ce jour-là. Pur, testé.
 */
type SessionDay = Extract<WeekPlanDay, { kind: "session" }>;

export function moveTargets(ctx: CoachContext, days: readonly WeekPlanDay[], session: SessionDay): Date[] {
  const type = session.suggestion.sessionType;
  if (!type) return [];
  return days
    .filter((d) => d.kind === "free")
    .map((d) => d.date)
    .filter((day) => {
      const dayCtx: CoachContext = { ...ctx, now: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9) };
      const c = buildConstraints(buildCoachFacts(dayCtx, day));
      return !c.restRequired && c.allowedTypes.includes(type) && session.suggestion.durationMin <= c.maxDurationMin;
    });
}

export function movedTo(s: CoachSuggestion, to: Date): CoachSuggestion {
  return { ...s, targetDate: isoDate(to) };
}

/** Le suivant, dans la bibliothèque, de même type et même phase, autorisé et
 * pas déjà dans la séance ; null s'il n'y en a pas d'autre. */
export function replacementFor(session: SessionDay, index: number): string | null {
  const ids = session.suggestion.exerciseIds;
  const current = ids[index];
  const pool = allowedExercises(session.constraints);
  const me = pool.find((e) => e.id === current);
  if (!me) return null;
  const same = pool.filter((e) => e.type === me.type && e.phase === me.phase);
  const start = same.findIndex((e) => e.id === current);
  for (let k = 1; k <= same.length; k++) {
    const next = same[(start + k) % same.length];
    if (!ids.includes(next.id)) return next.id;
  }
  return null;
}

export function withExercise(s: CoachSuggestion, index: number, id: string): CoachSuggestion {
  return { ...s, exerciseIds: s.exerciseIds.map((x, i) => (i === index ? id : x)) };
}


/** Un jour affiché, avec le jour d'origine de sa séance (clé stable). */
export type EditedDay = WeekPlanDay & { origin: number };

const dayOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
};

/** La semaine avec les modifications (clé : jour d'origine de la séance) :
 * séance déplacée vers son nouveau jour, l'ancien redevient libre. */
export function applyEdits(days: readonly WeekPlanDay[], edits: Readonly<Record<number, CoachSuggestion>>): EditedDay[] {
  const movedTo = new Map<number, number>();
  for (const d of days) {
    const e = d.kind === "session" ? edits[d.date.getTime()] : undefined;
    if (e && dayOf(e.targetDate) !== d.date.getTime()) movedTo.set(dayOf(e.targetDate), d.date.getTime());
  }
  return days.map((d): EditedDay => {
    const key = d.date.getTime();
    const origin = movedTo.get(key);
    if (origin !== undefined && d.kind === "free") {
      const src = days.find((x) => x.date.getTime() === origin) as SessionDay;
      return { ...src, date: d.date, suggestion: edits[origin], origin };
    }
    if (d.kind === "session" && edits[key]) {
      if (dayOf(edits[key].targetDate) !== key) return { date: d.date, kind: "free", origin: key };
      return { ...d, suggestion: edits[key], origin: key };
    }
    return { ...d, origin: key };
  });
}
