import { NEVER_RECURRENCE, type Recurrence } from "@/lib/recurrence";
import { OTHER_OPTION } from "@/onboarding/options";
import type { ActivityType } from "@/agenda/store";
import type { SessionIntensity, TrainingSession } from "@/sessions/store";

/** État du formulaire de séance du Planning — sorti de
 * app/(tabs)/planning.tsx tel quel. */

export const DURATION_OPTIONS = [30, 45, 60, 90];

/** Sélection affichée par le sélecteur "Type de séance" — `activityType`
 * (5 valeurs existantes) + la sentinelle `OTHER_OPTION` (même convention que
 * BreedField/CoatField/InjuryHistoryField/goal-modal.tsx pour "Autre /
 * saisie libre"). Décorrélée de `activityType` lui-même : ce dernier garde
 * toujours une valeur technique valide (jamais "Autre"), nécessaire tant que
 * l'enum existant n'est pas étendu — cf. son commentaire sur TrainingSession. */
/** Un jour de repos occupe la journée : pas de durée à choisir, la séance est
 * enregistrée sans durée (null, déjà géré partout). Le pansage, lui, a une
 * heure et une durée comme les autres séances (retour du 16/11) ; il ne compte
 * simplement pas comme du travail dans les statistiques (cf. isRestActivity). */
export function isFullDay(form: Pick<SessionForm, "activityType" | "typeSelection">): boolean {
  // « Autre » garde l'ancien type technique en coulisse : une séance libre
  // (« Séance à la plage ») n'est jamais une journée de repos.
  return form.typeSelection !== OTHER_OPTION && form.activityType === "repos";
}

/** Le paddock peut durer une heure ou toute la journée : « Journée complète »
 * s'ajoute aux durées, et la séance est alors enregistrée sans durée, comme
 * un jour de repos (elle ne gonfle pas le temps de travail des statistiques). */
export function allowsFullDay(form: Pick<SessionForm, "activityType" | "typeSelection">): boolean {
  return form.typeSelection !== OTHER_OPTION && form.activityType === "liberte";
}

export function durationFor(
  form: Pick<SessionForm, "activityType" | "typeSelection" | "durationMinutes"> & { fullDay?: boolean }
): number | null {
  if (isFullDay(form)) return null;
  if (form.fullDay && allowsFullDay(form)) return null;
  return form.durationMinutes;
}

export type SessionTypeSelection = ActivityType | typeof OTHER_OPTION;

export type SessionForm = {
  activityType: ActivityType;
  typeSelection: SessionTypeSelection;
  customActivityLabel: string;
  date: Date | null;
  time: string;
  durationMinutes: number;
  /** « Journée complète » choisie (paddock seulement, cf. allowsFullDay). */
  fullDay: boolean;
  intensity: SessionIntensity;
  notes: string;
  recurrence: Recurrence;
  /** Chevaux visés à la création — vide = « aucun choix explicite », donc la
   * cible par défaut de la vue (cf. defaultHorseIds : aucun en vue « Tous »,
   * sinon le cheval ciblé). Ignoré en édition, comme pour les rendez-vous. */
  horseIds: string[];
  /** « Planifier » (faux, défaut) ou « Enregistrer une séance faite » (vrai).
   * Les deux gestes produisent la même TrainingSession — seul `completed`
   * change (cf. addSession) —, mais ce ne sont pas la même intention : noter
   * après coup la séance du matin obligeait sinon à créer la séance puis à
   * la cocher, et rien dans le formulaire ne disait laquelle des deux choses
   * on était en train de faire. Ignoré en édition : la carte de la séance
   * garde son propre « Marquer faite » (cf. SessionCard). */
  completed: boolean;
  /** Qui monte (cf. planning/components/RiderField.tsx) : un compte de
   * l'équipe, ou un simple nom quand `riderOther`. */
  riderUserId: string | null;
  riderName: string;
  riderOther: boolean;
};

export function emptyForm(): SessionForm {
  return {
    activityType: "dressage",
    typeSelection: "dressage",
    customActivityLabel: "",
    date: new Date(),
    time: "",
    durationMinutes: 45,
    fullDay: false,
    intensity: "medium",
    notes: "",
    recurrence: NEVER_RECURRENCE,
    horseIds: [],
    completed: false,
    riderUserId: null,
    riderName: "",
    riderOther: false,
  };
}

/**
 * Formulaire demandé par `?openForm=session&done=1` : « Séance · Déjà
 * montée » du « + » et « Noter » de Bouger (« La semaine de … ») notent une
 * séance FAITE ; sans `done`, une séance à planifier (comportement d'avant).
 */
export function requestedSessionForm(done: string | undefined): SessionForm | undefined {
  return done === "1" ? { ...emptyForm(), completed: true } : undefined;
}

export function formFromSession(session: TrainingSession): SessionForm {
  return {
    activityType: session.activityType,
    typeSelection: session.customActivityLabel ? OTHER_OPTION : session.activityType,
    customActivityLabel: session.customActivityLabel ?? "",
    date: session.date,
    time: session.time,
    durationMinutes: session.durationMinutes ?? 45,
    fullDay: session.activityType === "liberte" && session.durationMinutes == null,
    intensity: session.intensity ?? "medium",
    notes: session.notes,
    recurrence: NEVER_RECURRENCE,
    horseIds: [],
    completed: session.completed,
    riderUserId: session.riderUserId ?? null,
    riderName: session.riderName ?? "",
    riderOther: !session.riderUserId && !!session.riderName,
  };
}

/**
 * Formulaire de « Planifier la prochaine » (cf. sessions/nextSession.ts) :
 * même type, heure, durée, intensité et cavalier que la séance qui vient
 * d'être faite, à la date proposée (aujourd'hui si elle est illisible) ; ni notes ni récurrence, et toujours
 * « à faire ». `isoDate` : AAAA-MM-JJ (date locale), ignorée si invalide.
 */
export function nextFormFrom(session: TrainingSession, isoDate: string | undefined): SessionForm {
  const m = isoDate ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate) : null;
  const date = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  return {
    ...formFromSession(session),
    date: date && !Number.isNaN(date.getTime()) ? date : new Date(),
    notes: "",
    completed: false,
    horseIds: session.horseId ? [session.horseId] : [],
  };
}
