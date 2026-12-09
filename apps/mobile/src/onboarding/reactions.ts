import { coachCanPlan, type HorseStatus } from "@/onboarding/horseStatus";
import { t } from "@/i18n";

/**
 * Réactions de l'onboarding (1.4.0) : l'écran suivant commence par une
 * courte phrase qui répond à la réponse d'avant (« Enchanté, Floy ! »), pour
 * que l'onboarding ressemble à une conversation et non à un formulaire. La
 * voix est celle de l'app (le cheval reste la mascotte, pas un personnage
 * inventé) ; jamais de diagnostic ni de promesse. Pur, testé.
 */
export function nameReaction(name: string): string | null {
  const n = name.trim();
  return n ? t("Enchanté, {name} !", { name: n }) : null;
}

export function statusReaction(status: HorseStatus | null, name: string): string | null {
  switch (status) {
    case "fit":
      return t("Parfait, on va faire travailler {name} en douceur et avec variété.", { name });
    case "reopening":
      return t("On reprend doucement : des séances courtes pour {name}, puis on augmente.", { name });
    case "resting":
      return t("{name} se repose : je garde son carnet à jour en attendant.", { name });
    case "injured":
      return t("Pas de séance pour {name} tant que son vétérinaire n'a pas donné son accord.", { name });
    default:
      return null;
  }
}

export function scheduleReaction(weekdays: readonly number[], name: string): string | null {
  const n = weekdays.length;
  if (n === 0) return null;
  if (n <= 2) return t("{n} jour{s} par semaine : de quoi garder {name} en mouvement.", { n, s: n > 1 ? "s" : "", name });
  if (n <= 5) return t("{n} jours par semaine : un bon rythme pour {name}.", { n, name });
  return t("{n} jours par semaine : je prévoirai aussi des jours de repos pour {name}.", { n, name });
}

/** L'écran des besoins suit les jours (coach possible) ou l'état du cheval. */
export function needsReaction({ status, weekdays, name }: { status: HorseStatus | null; weekdays: readonly number[]; name: string }): string | null {
  if (status === null) return null;
  return coachCanPlan(status) ? scheduleReaction(weekdays, name) : statusReaction(status, name);
}

/** Réaction prête pour OnboardingShell, avec le médaillon du cheval. */
export function reactionOf(
  text: string | null,
  horse: { name: string; coat: string | null } | undefined
): { text: string; horseName: string; coat: string | null } | null {
  return text && horse ? { text, horseName: horse.name.trim(), coat: horse.coat } : null;
}
