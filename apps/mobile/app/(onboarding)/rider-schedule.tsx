import { View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { OnboardingShell } from "@/components/onboarding";
import { ChoiceChip as Chip } from "@/onboarding/components/ChoiceChip";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding, type RiderLevel } from "@/onboarding/store";
import { DISCIPLINES, RIDER_LEVELS } from "@/onboarding/options";
import { RIDER_LEVEL_STEPS, riderLevelHint } from "@/onboarding/riderLevels";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { DEFAULT_AVAILABILITY, MINUTES_CHOICES, ONBOARDING_AVAILABILITY_KEY, availabilityFor, workloadFromDays } from "@/coach/availability";
import { setCoachAvailability, useCoachAvailabilityState } from "@/coach/availabilityStore";
import { DAY_LABELS, formatDuration } from "@/lib/dateFormat";
import { track } from "@/lib/analytics";
import { statusReaction, reactionOf } from "@/onboarding/reactions";
import { statusOf } from "@/onboarding/horseStatus";
import { t } from "@/i18n";

const WEEKDAY_NAMES = () => [t("lundi"), t("mardi"), t("mercredi"), t("jeudi"), t("vendredi"), t("samedi"), t("dimanche")];

/**
 * Tes séances (coach de la semaine, 1.4.0) : ton niveau, les jours où tu
 * peux monter et le temps que tu as. Le coach s'en sert pour préparer la
 * semaine du cheval (coach/weekPlan.ts). Gardé sous une clé provisoire,
 * recopié sur le cheval à la fin de l'onboarding.
 */
export default function RiderScheduleStep() {
  const steps = useOnboardingSteps();
  const { rider, setRider, editingHorse, updateEditingHorse } = useOnboarding();
  const name = editingHorse.name.trim() || t("ton cheval");
  const guard = useAdvanceGuard();
  const { availability: all } = useCoachAvailabilityState();
  const stored = all[ONBOARDING_AVAILABILITY_KEY];
  // Rien de coché tant que le cavalier n'a pas choisi : pas de faux réglage.
  const days = stored?.weekdays ?? [];
  const minutes = stored?.minutes ?? DEFAULT_AVAILABILITY.minutes;
  const set = (patch: Partial<{ weekdays: number[]; minutes: number }>) =>
    setCoachAvailability(ONBOARDING_AVAILABILITY_KEY, { ...availabilityFor(all, ONBOARDING_AVAILABILITY_KEY), weekdays: days, minutes, ...patch });

  function next(skipped: boolean) {
    if (!guard.tryAdvance()) return;
    if (skipped) setCoachAvailability(ONBOARDING_AVAILABILITY_KEY, DEFAULT_AVAILABILITY);
    // Le rythme de la semaine (objectif « Bouger ») vient des jours cochés :
    // plus d'écran rythme qui pourrait les contredire.
    else updateEditingHorse({ workload: workloadFromDays(days.length) });
    track("onboarding_rider_schedule", { days: skipped ? 0 : days.length, minutes, level: rider.level ?? "", skipped });
    // Puis son objectif, qui choisit son programme (horse-goal.tsx).
    router.push(steps.withRhythm ? "/(onboarding)/horse-rhythm" : "/(onboarding)/horse-goal");
  }

  return (
    <OnboardingShell
      stepId="rider_schedule"
      reaction={reactionOf(statusReaction(statusOf(editingHorse), name))}
      step={steps.schedule ?? 4}
      total={steps.total}
      overline={t("Tes séances")}
      title={t("Quand peux-tu monter {name} ?", { name })}
      titleAccent={name}
      subtitle={t("Ses séances sont préparées pour tes jours et ton temps, à ton niveau.")}
      ctaDisabled={days.length === 0}
      onNext={() => next(false)}
      secondaryLabel={t("Je ne sais pas encore")}
      onSecondary={() => next(true)}
    >
      <View className="gap-6">
        <View className="gap-3">
          <Text className="text-subhead font-semibold text-text">{t("Les jours où tu peux monter")}</Text>
          <View className="flex-row justify-between">
            {DAY_LABELS.map((label, i) => (
              <Chip
                key={i}
                label={label}
                a11y={WEEKDAY_NAMES()[i]}
                role="checkbox"
                round
                on={days.includes(i + 1)}
                onPress={() => set({ weekdays: days.includes(i + 1) ? days.filter((d) => d !== i + 1) : [...days, i + 1] })}
              />
            ))}
          </View>
        </View>
        <View className="gap-3">
          <Text className="text-subhead font-semibold text-text">{t("Temps par séance")}</Text>
          <View className="flex-row gap-2">
            {MINUTES_CHOICES.map((m) => (
              <View key={m} className="flex-1">
                <Chip label={formatDuration(m)} role="radio" on={minutes === m} onPress={() => set({ minutes: m })} />
              </View>
            ))}
          </View>
        </View>
        <View className="gap-3">
          <Text className="text-subhead font-semibold text-text">{t("Ton niveau")}</Text>
          <View className="flex-row flex-wrap gap-2">
            {RIDER_LEVEL_STEPS.map((level) => (
              <Chip
                key={level}
                label={RIDER_LEVELS.find((o) => o.value === level)?.label ?? level}
                role="radio"
                on={rider.level === level}
                onPress={() => setRider({ level })}
              />
            ))}
          </View>
          {/* Ce qu'on sait déjà faire à ce niveau : on se situe sans hésiter. */}
          {riderLevelHint(rider.level) ? <Text className="text-footnote text-muted">{riderLevelHint(rider.level)}</Text> : null}
        </View>
        {/* Ses autres disciplines (1.4.0) : Gin varie entre elles dès sa première semaine. */}
        <View className="gap-3">
          <Text className="text-subhead font-semibold text-text">{t("{name} fait aussi", { name })}</Text>
          <View className="flex-row flex-wrap gap-2">
            {DISCIPLINES.filter((d) => d.value !== editingHorse.discipline).map((d) => {
              const others = availabilityFor(all, ONBOARDING_AVAILABILITY_KEY).otherDisciplines ?? [];
              const on = others.includes(d.value);
              return (
                <Chip
                  key={d.value}
                  label={d.label}
                  role="checkbox"
                  on={on}
                  onPress={() =>
                    setCoachAvailability(ONBOARDING_AVAILABILITY_KEY, {
                      ...availabilityFor(all, ONBOARDING_AVAILABILITY_KEY),
                      weekdays: days,
                      minutes,
                      otherDisciplines: on ? others.filter((x) => x !== d.value) : [...others, d.value],
                    })
                  }
                />
              );
            })}
          </View>
        </View>
      </View>
    </OnboardingShell>
  );
}
