import { View } from "react-native";
import { router } from "expo-router";
import { OnboardingShell, OptionCard } from "@/components/onboarding";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { NEED_OPTIONS } from "@/onboarding/options";
import { toggleNeed } from "@/onboarding/needs";
import { track } from "@/lib/analytics";
import { hapticSelection } from "@/lib/haptics";
import { needsReaction, reactionOf } from "@/onboarding/reactions";
import { statusOf } from "@/onboarding/horseStatus";
import { useCoachAvailabilityState } from "@/coach/availabilityStore";
import { ONBOARDING_AVAILABILITY_KEY } from "@/coach/availability";
import { WEEK_COACH_ENABLED } from "@/lib/features";
import { t } from "@/i18n";

/** Ce que le cavalier veut suivre pour son cheval, en un ou plusieurs
 * touchers (rien n'est pré-coché : aucun choix n'est sûr pour lui). Ouvre la
 * bonne première action, compose l'écran de résultat et l'ordre des
 * bénéfices du paywall (cf. onboarding/needs.ts). Facultatif : « Passer ». */
export default function NeedsStep() {
  const steps = useOnboardingSteps();
  const { horses, needs, setNeeds } = useOnboarding();
  const primary = horses.find((h) => h.isPrimary) ?? horses[0];
  const name = primary?.name.trim() || t("ton cheval");
  const guard = useAdvanceGuard();
  const { availability } = useCoachAvailabilityState();

  function next(skipped: boolean) {
    if (!guard.tryAdvance()) return;
    if (skipped) setNeeds([]);
    track("onboarding_needs_chosen", { needs: skipped ? "" : needs.join(","), count: skipped ? 0 : needs.length, skipped });
    router.push("/(onboarding)/first-action");
  }

  return (
    <OnboardingShell
      stepId="needs"
      reaction={reactionOf(primary && WEEK_COACH_ENABLED ? needsReaction({ status: statusOf(primary), weekdays: availability[ONBOARDING_AVAILABILITY_KEY]?.weekdays ?? [], name }) : null, primary)}
      step={steps.needs}
      total={steps.total}
      overline={t("Ton suivi")}
      title={t("Qu'est-ce que tu veux suivre pour {name} ?", { name })}
      titleAccent={name}
      subtitle={t("Choisis tout ce qui compte pour toi.")}
      ctaDisabled={needs.length === 0}
      onNext={() => next(false)}
      ctaTestID="needs-continue"
      secondaryLabel={t("Passer")}
      onSecondary={() => next(true)}
    >
      <View className="gap-3">
        {NEED_OPTIONS.map((opt) => (
          <OptionCard
            key={opt.value}
            label={opt.label}
            icon={opt.icon}
            selected={needs.includes(opt.value)}
            multiple
            onPress={() => {
              hapticSelection();
              setNeeds(toggleNeed(needs, opt.value));
            }}
          />
        ))}
      </View>
    </OnboardingShell>
  );
}
