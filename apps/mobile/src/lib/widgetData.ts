import { isoDay } from "@/lib/dateFormat";
import type { ProgramWidget } from "@/coach/programWidget";
import { t as tr } from "@/i18n";

/**
 * Données du widget iOS — miroir exact de `WidgetData` dans
 * targets/horsetrack-widget/HorsetrackWidget.swift : un champ ajouté ici doit
 * l'être là-bas (optionnel côté Swift, pour relire sans erreur ce qu'une
 * ancienne version de l'app a écrit).
 *
 * Les dates voyagent en « AAAA-MM-JJ » et non en libellé (« Demain ») : le
 * widget s'affiche des heures après l'écriture, parfois le lendemain, sans
 * que l'app soit rouverte. C'est lui qui compare au jour réel, et masque la
 * séance du jour quand ce n'est plus le jour.
 */
export type WidgetData = {
  /** Jour auquel se rapportent `todaySession*` et la progression. */
  day: string;
  horseName: string;
  todaySessionTitle: string | null;
  todaySessionDurationMin: number | null;
  todaySessionTime: string | null;
  todaySessionDone: boolean;
  weeklyDone: number;
  weeklyTotal: number;
  nextEventTitle: string | null;
  nextEventDay: string | null;
  nextEventTime: string | null;
  alertsCount: number;
  /** Cheval vivant (widget « Mon cheval », cf. horses/livingHorse.ts) : null
   * tant que la fonctionnalité est éteinte. Le widget recalcule « il
   * t'attend » à partir de `lastActivityDay` quand l'app n'est pas rouverte. */
  mood: string | null;
  coat: string | null;
  streakWeeks: number;
  lastActivityDay: string | null;
  /** Bloc de programme en cours (widget « Son programme », coach/programWidget.ts), sinon null. */
  programTitle: string | null;
  programWeek: number | null;
  programTotalWeeks: number | null;
  programDone: number | null;
  programPlanned: number | null;
  programNextDay: string | null;
  programNextTitle: string | null;
};

export type WidgetSource = {
  today: Date;
  horseName: string | null;
  todaySession: { title: string; durationMinutes: number | null; time: string; completed: boolean } | null;
  weeklyDone: number;
  weeklyTotal: number;
  nextEvent: { title: string; date: Date; time: string } | null;
  alertsCount: number;
  living?: { mood: string; coat: string; streakWeeks: number; lastActivity: Date | null } | null;
  program?: ProgramWidget | null;
};

export function buildWidgetData(src: WidgetSource): WidgetData {
  const time = (t: string | undefined) => (t && t.trim() ? t.trim() : null);
  return {
    day: isoDay(src.today),
    horseName: src.horseName?.trim() || tr("Mon cheval"),
    todaySessionTitle: src.todaySession?.title ?? null,
    todaySessionDurationMin: src.todaySession?.durationMinutes ?? null,
    todaySessionTime: time(src.todaySession?.time),
    todaySessionDone: src.todaySession?.completed ?? false,
    weeklyDone: src.weeklyDone,
    weeklyTotal: src.weeklyTotal,
    nextEventTitle: src.nextEvent?.title ?? null,
    nextEventDay: src.nextEvent ? isoDay(src.nextEvent.date) : null,
    nextEventTime: time(src.nextEvent?.time),
    alertsCount: src.alertsCount,
    mood: src.living?.mood ?? null,
    coat: src.living?.coat ?? null,
    streakWeeks: src.living?.streakWeeks ?? 0,
    lastActivityDay: src.living?.lastActivity ? isoDay(src.living.lastActivity) : null,
    programTitle: src.program?.title ?? null,
    programWeek: src.program?.week ?? null,
    programTotalWeeks: src.program?.totalWeeks ?? null,
    programDone: src.program?.done ?? null,
    programPlanned: src.program?.planned ?? null,
    programNextDay: src.program?.nextDay ?? null,
    programNextTitle: src.program?.nextTitle ?? null,
  };
}
