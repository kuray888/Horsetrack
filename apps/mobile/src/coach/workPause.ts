import type { HorseFitnessLevel, HorseRecoveryStatus } from "@/onboarding/store";
import { t } from "@/i18n";

/**
 * « Mon cheval s'arrête » (onglet Coach et onboarding, 1.4.0) : Gin demande
 * pourquoi, depuis quand, pour combien de temps et, s'il est blessé ou
 * malade, si le vétérinaire l'a vu ; puis il range l'arrêt dans les champs
 * du cheval (blessure en cours, ou au repos : le coach ne propose plus de
 * séance) et montre son plan. Jamais de diagnostic ni de traitement : pour
 * une blessure, le seul conseil est d'appeler le vétérinaire, qui décide
 * de la reprise. Pur, testé.
 */
export type PauseReason = "injury" | "illness" | "rest" | "retired";
export type PauseLength = "days" | "weeks" | "months" | "unknown";
export type PauseSince = "today" | "week" | "month" | "longer";
/** Arrêt saisi pendant l'onboarding, avant que le cheval ait son identifiant. */
export const ONBOARDING_PAUSE_KEY = "onboarding";

/** L'arrêt tel que gardé sur l'appareil (today/checkInStore.ts). */
export type PauseRecord = {
  reason: PauseReason;
  since: string;
  length: PauseLength;
  vetSeen: boolean | null;
  repriseUntil: string | null;
  /** Début de la reprise : la bonne semaine du programme de reprise. */
  repriseFrom?: string | null;
};

export type WorkPause = { reason: PauseReason; since: Date; length: PauseLength; vetSeen: boolean | null };

/** Nom de la blessure créée par l'arrêt (reconnaissable dans la fiche). */
export const PAUSE_INJURY_TYPE = { injury: t("Blessure (arrêt)"), illness: t("Maladie (arrêt)") } as const;

const DAY = 86_400_000;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const needsVet = (reason: PauseReason) => reason === "injury" || reason === "illness";

type InjuryLike = { id: string; type: string; occurredAt: Date | null; recoveryStatus: HorseRecoveryStatus | null; note: string };

export function stopWorkPatch<I extends InjuryLike>(
  h: { fitnessLevel: HorseFitnessLevel | null; injuries: I[] },
  pause: WorkPause,
  newId: () => string
): { fitnessLevel: HorseFitnessLevel | null; injuries: I[] } {
  if (!needsVet(pause.reason)) return { fitnessLevel: "RESTING", injuries: h.injuries };
  if (h.injuries.some((i) => i.recoveryStatus === "IN_PROGRESS")) return { fitnessLevel: h.fitnessLevel, injuries: h.injuries };
  const injury = { id: newId(), type: PAUSE_INJURY_TYPE[pause.reason as "injury" | "illness"], occurredAt: pause.since, recoveryStatus: "IN_PROGRESS", note: "" } as I;
  return { fitnessLevel: h.fitnessLevel, injuries: [...h.injuries, injury] };
}

export function sinceDate(since: PauseSince, now: Date): Date {
  const back = { today: 0, week: 3, month: 14, longer: 60 }[since];
  return addDays(now, -back);
}

/** Reprise prévue : un repère tiré de « pour combien de temps », jamais pour
 * une retraite ni quand on ne sait pas (le vétérinaire décide). */
export function expectedEnd(p: WorkPause): Date | null {
  if (p.reason === "retired" || p.length === "unknown") return null;
  return addDays(p.since, { days: 7, weeks: 28, months: 90 }[p.length]);
}

/** Semaines de reprise progressive proposées par Gin, selon la durée de l'arrêt. */
export function repriseWeeks(stopDays: number): number {
  if (stopDays <= 14) return 1;
  if (stopDays <= 42) return 2;
  if (stopDays <= 90) return 4;
  return 6;
}

export type PausePlan = { callVet: boolean; resumeOn: Date | null; repriseWeeks: number; steps: string[] };

export function pausePlan(p: WorkPause, horseName: string, now: Date): PausePlan {
  const name = horseName.trim() || t("ton cheval");
  const resumeOn = expectedEnd(p);
  const stopDays = Math.max(0, Math.round(((resumeOn ?? now).getTime() - p.since.getTime()) / DAY));
  const weeks = p.reason === "retired" ? 0 : repriseWeeks(stopDays);
  const steps: string[] = [];
  const callVet = needsVet(p.reason) && p.vetSeen !== true;
  if (callVet) steps.push(t("Appelle ton vétérinaire : c'est lui qui dit ce que {name} peut faire et quand.", { name }));
  if (p.reason === "retired") {
    steps.push(t("Gin ne propose plus de séance à {name}.", { name }));
    steps.push(t("Ses soins restent rappelés (maréchal, vermifuge, vaccins) et ses souvenirs continuent dans son carnet."));
    return { callVet, resumeOn: null, repriseWeeks: 0, steps };
  }
  steps.push(
    needsVet(p.reason)
      ? t("Gin ne propose plus de séance : le vétérinaire décide de la reprise.")
      : t("Gin ne propose plus de séance pendant le repos de {name}.", { name })
  );
  if (needsVet(p.reason)) steps.push(t("Note ses rendez-vous et les consignes du vétérinaire dans son carnet : les rappels arrivent avant chaque rendez-vous."));
  else steps.push(t("Ses soins continuent d'être rappelés : maréchal, vermifuge, vaccins."));
  steps.push(t("Chaque jour, dis à Gin comment va {name} : il en tient compte.", { name }));
  steps.push(
    weeks === 1
      ? t("Le jour où {name} reprend le travail, touche « Il reprend le travail » : Gin prépare une semaine de reprise en douceur.", { name })
      : t("Le jour où {name} reprend le travail, touche « Il reprend le travail » : Gin prépare {n} semaines de reprise en douceur.", { name, n: weeks })
  );
  return { callVet, resumeOn, repriseWeeks: weeks, steps };
}

export type PauseStatus = "working" | "stopped" | "reprise" | "reprise_done";

/** Où en est l'arrêt, pour l'onglet Coach. À l'arrêt : au repos ou blessure
 * en cours (champs synchronisés) ; en reprise : la fin notée sur l'appareil
 * au toucher de « Il reprend le travail ». */
export function pauseStatus(
  h: { fitnessLevel: HorseFitnessLevel | null; injuries: { recoveryStatus: HorseRecoveryStatus | null }[] },
  record: { repriseUntil: string | null } | null,
  now: Date
): PauseStatus {
  if (h.fitnessLevel === "RESTING" || h.injuries.some((i) => i.recoveryStatus === "IN_PROGRESS")) return "stopped";
  if (h.fitnessLevel === "REOPENING" && record?.repriseUntil) return new Date(record.repriseUntil) > now ? "reprise" : "reprise_done";
  return "working";
}

/** Fin de la reprise en douceur, comptée depuis la durée réelle de l'arrêt. */
export function repriseEnd(sinceIso: string, now: Date): Date {
  const days = Math.max(0, Math.round((now.getTime() - new Date(sinceIso).getTime()) / DAY));
  return addDays(now, repriseWeeks(days) * 7);
}

/** « Il reprend le travail », touché depuis l'onglet Coach ou « Planifier ma
 * semaine » : la reprise commence maintenant, sa fin dépend de la durée de
 * l'arrêt (14 jours supposés s'il n'a jamais été déclaré). */
export function resumedRecord(record: PauseRecord | null, now: Date): PauseRecord {
  const since = record?.since ?? addDays(now, -14).toISOString();
  return {
    reason: record?.reason ?? "rest",
    since,
    length: record?.length ?? "unknown",
    vetSeen: record?.vetSeen ?? null,
    repriseUntil: repriseEnd(since, now).toISOString(),
    repriseFrom: now.toISOString(),
  };
}
