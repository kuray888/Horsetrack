import { useEffect, useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import { OnboardingShell, SingleSelect } from "@/components/onboarding";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { onboardingCoachContext } from "@/onboarding/firstWeek";
import { statusOf } from "@/onboarding/horseStatus";
import { possibleFocuses } from "@/coach/program";
import { GOAL_LABEL, goalChoices, type ProgramGoal } from "@/coach/programGoal";
import { getProgramGoal, setProgramGoal } from "@/coach/programGoalStore";
import { ONBOARDING_AVAILABILITY_KEY } from "@/coach/availability";
import { colors } from "@/theme/colors";
import { hapticSelection } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const ADVANCE_DELAY_MS = 250;

const ICONS: Record<ProgramGoal, { name: "compass-outline" | "heart-pulse" | "horse-variant" | "fence" | "tree-outline" | "trophy-outline"; color: string }> = {
  guide: { name: "compass-outline", color: colors.primary },
  fitness: { name: "heart-pulse", color: colors.accent },
  flat: { name: "horse-variant", color: colors.primary },
  obstacles: { name: "fence", color: colors.accent },
  outdoor: { name: "tree-outline", color: colors.primary },
  competition: { name: "trophy-outline", color: colors.accent },
};

/**
 * « Qu'est-ce que tu cherches avec … ? » (décision du 2026-12-11) : l'objectif
 * du cavalier, en un toucher, après ses jours. Il choisit son premier
 * programme, annoncé sur « Sa première semaine » puis proposé sur l'Accueil
 * (coach/programGoal.ts). Seulement les objectifs possibles pour ce cheval ;
 * jamais pour un cheval blessé ou au repos (l'écran n'est pas sur ce chemin).
 * Facultatif : « Passer ».
 */
export default function HorseGoalStep() {
  const steps = useOnboardingSteps();
  const { editingHorse, rider, firstAction } = useOnboarding();
  const name = editingHorse.name.trim() || t("ton cheval");
  const [goal, setGoal] = useState<ProgramGoal | null>(() => getProgramGoal(ONBOARDING_AVAILABILITY_KEY));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guard = useAdvanceGuard();
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const options = useMemo(() => {
    const possible = possibleFocuses(onboardingCoachContext({ horse: editingHorse, rider, firstAction, now: new Date() }));
    return goalChoices(possible).map((g) => ({ value: g, label: GOAL_LABEL[g](), icon: ICONS[g] }));
  }, [editingHorse, rider, firstAction]);

  function next(chosen: ProgramGoal | null) {
    if (!guard.tryAdvance()) return;
    if (timer.current) clearTimeout(timer.current);
    track("onboarding_goal_chosen", { goal: chosen ?? "", skipped: !chosen, reopening: statusOf(editingHorse) === "reopening" });
    if (!chosen) setProgramGoal(ONBOARDING_AVAILABILITY_KEY, null);
    router.push("/(onboarding)/needs");
  }

  function choose(value: ProgramGoal) {
    hapticSelection();
    setGoal(value);
    setProgramGoal(ONBOARDING_AVAILABILITY_KEY, value);
    if (guard.advanced) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => next(value), prefersReducedMotion() ? 0 : ADVANCE_DELAY_MS);
  }

  return (
    <OnboardingShell
      stepId="horse_goal"
      step={steps.goal ?? 5}
      total={steps.total}
      overline={t("Son programme")}
      title={t("Qu'est-ce que tu cherches avec {name} ?", { name })}
      titleAccent={name}
      subtitle={t("Gin en fait un programme de plusieurs semaines : chaque séance préparée, pour ne plus monter à l'aveugle.")}
      ctaDisabled={!goal}
      onNext={() => next(goal)}
      secondaryLabel={t("Passer")}
      onSecondary={() => next(null)}
    >
      <SingleSelect options={options} value={goal} onChange={choose} />
    </OnboardingShell>
  );
}
