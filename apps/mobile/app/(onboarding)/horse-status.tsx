import { useEffect, useRef } from "react";
import { router } from "expo-router";
import { OnboardingShell, SingleSelect } from "@/components/onboarding";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { coachCanPlan, horseStatusPatch, statusOf, type HorseStatus } from "@/onboarding/horseStatus";
import type { Option } from "@/onboarding/options";
import { colors } from "@/theme/colors";
import { hapticSelection } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { nameReaction, reactionOf } from "@/onboarding/reactions";
import { t } from "@/i18n";
import { saveWorkPause } from "@/today/checkInStore";
import { ONBOARDING_PAUSE_KEY } from "@/coach/workPause";

const ADVANCE_DELAY_MS = 250;

const STATUSES: Option<HorseStatus>[] = [
  { value: "fit", label: t("En forme"), icon: { name: "thumb-up-outline", color: colors.primary } },
  { value: "reopening", label: t("En reprise"), icon: { name: "sprout-outline", color: colors.success } },
  { value: "resting", label: t("Au repos, en vacances ou à la retraite"), icon: { name: "weather-night", color: colors.textMuted } },
  { value: "injured", label: t("Blessé ou en soins"), icon: { name: "medical-bag", color: colors.accent } },
];

/**
 * « Comment va {cheval} ? » (coach de la semaine, 1.4.0) : un toucher. En
 * forme ou en reprise, le coach prépare ses séances (écran suivant : tes
 * jours) ; blessé ou au repos, aucune séance : on passe directement à la
 * suite, son carnet restera à jour.
 */
export default function HorseStatusStep() {
  const steps = useOnboardingSteps();
  const { editingHorse, updateEditingHorse } = useOnboarding();
  const name = editingHorse.name.trim() || t("ton cheval");
  const status = statusOf(editingHorse);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guard = useAdvanceGuard();
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function next(chosen: HorseStatus | null) {
    if (!guard.tryAdvance()) return;
    if (timer.current) clearTimeout(timer.current);
    track("onboarding_horse_status", { status: chosen ?? "" });
    if (coachCanPlan(chosen)) {
      // Revenu en arrière et passé « En forme » : l'arrêt noté avant ne vaut plus.
      saveWorkPause(ONBOARDING_PAUSE_KEY, null);
      router.push("/(onboarding)/rider-schedule");
    }
    else router.push("/(onboarding)/horse-pause");
  }

  function choose(value: HorseStatus) {
    hapticSelection();
    updateEditingHorse(horseStatusPatch(value, editingHorse.injuries));
    if (guard.advanced) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => next(value), prefersReducedMotion() ? 0 : ADVANCE_DELAY_MS);
  }

  return (
    <OnboardingShell
      stepId="horse_status"
      reaction={reactionOf(nameReaction(editingHorse.name))}
      step={steps.status ?? 3}
      total={steps.total}
      overline={t("Ton cheval")}
      title={t("Comment va {name} en ce moment ?", { name })}
      titleAccent={name}
      subtitle={
        status === "injured"
          ? t("C'est le vétérinaire qui décide du travail : on garde son carnet à jour en attendant.")
          : t("On prépare ses séances en conséquence. Tu pourras le changer quand tu veux.")
      }
      ctaDisabled={!status}
      onNext={() => next(status)}
    >
      <SingleSelect options={STATUSES} value={status} onChange={choose} />
    </OnboardingShell>
  );
}
