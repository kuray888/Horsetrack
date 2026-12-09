import { useEffect, useRef } from "react";
import { router } from "expo-router";
import { OnboardingShell, SingleSelect } from "@/components/onboarding";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding, type HorseWorkload } from "@/onboarding/store";
import { HORSE_WORKLOADS } from "@/onboarding/options";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { hapticSelection } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { nameReaction, reactionOf } from "@/onboarding/reactions";
import { t } from "@/i18n";

const ADVANCE_DELAY_MS = 250;

/**
 * Rythme de la semaine du cheval (1.4.0, test A/B `onboarding_rhythm`), en un
 * toucher : c'est sa charge de travail, qui devient l'objectif « Bouger » de
 * « La semaine de … » (cf. today/weekNeeds.ts, defaultWeeklyTarget). Un repos
 * compte aussi. Facultatif : « Passer » garde l'objectif par défaut (3 jours).
 */
export default function HorseRhythmStep() {
  const steps = useOnboardingSteps();
  const { editingHorse, updateEditingHorse } = useOnboarding();
  const name = editingHorse.name.trim() || t("ton cheval");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guard = useAdvanceGuard();
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function next(skipped: boolean) {
    if (!guard.tryAdvance()) return;
    if (timer.current) clearTimeout(timer.current);
    track("onboarding_rhythm_chosen", { workload: skipped ? "" : (editingHorse.workload ?? ""), skipped });
    router.push("/(onboarding)/needs");
  }

  function choose(workload: HorseWorkload) {
    hapticSelection();
    updateEditingHorse({ workload });
    if (guard.advanced) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => next(false), prefersReducedMotion() ? 0 : ADVANCE_DELAY_MS);
  }

  return (
    <OnboardingShell
      stepId="horse_rhythm"
      reaction={reactionOf(nameReaction(editingHorse.name), editingHorse)}
      step={steps.rhythm ?? 3}
      total={steps.total}
      overline={t("Sa semaine")}
      title={t("À quel rythme bouge {name} ?", { name })}
      titleAccent={name}
      subtitle={t("C'est son objectif de la semaine. Un jour de repos compte aussi.")}
      ctaDisabled={!editingHorse.workload}
      onNext={() => next(false)}
      secondaryLabel={t("Passer")}
      onSecondary={() => next(true)}
    >
      <SingleSelect options={HORSE_WORKLOADS} value={editingHorse.workload} onChange={choose} />
    </OnboardingShell>
  );
}
