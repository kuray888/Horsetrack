import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { OnboardingShell } from "@/components/onboarding";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { ONBOARDING_COATS, onboardingCoatArt } from "@/onboarding/coats";
import { HorseMonogram } from "@/horses/components/HorseMonogram";
import { PopOnChange } from "@/components/motion";
import { coatColors } from "@/theme/coats";
import { hapticSelection } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const MONOGRAM_SIZE = 120;

/**
 * La robe du cheval (1.4.0) : elle colore son médaillon (initiale sur la
 * couleur de sa robe, décision du 2026-12-08 : plus de dessin), celui de
 * l'Accueil tant qu'il n'a pas de photo. Facultative : « Je ne sais pas »
 * garde le bai, modifiable depuis la fiche.
 */
export default function HorseCoat() {
  const steps = useOnboardingSteps();
  const { editingHorse, updateEditingHorse } = useOnboarding();
  const guard = useAdvanceGuard();
  const name = editingHorse.name.trim() || t("ton cheval");
  const coat = editingHorse.coat;

  function next(skipped: boolean) {
    if (!guard.tryAdvance()) return;
    if (skipped) updateEditingHorse({ coat: null });
    track("living_horse_coat_set", { coat: skipped ? "skipped" : onboardingCoatArt(coat), onboarding: true });
    router.push(steps.withRhythm ? "/(onboarding)/horse-rhythm" : "/(onboarding)/needs");
  }

  return (
    <OnboardingShell
      stepId="horse_coat"
      step={steps.coat ?? 3}
      total={steps.total}
      overline={t("Ton cheval")}
      title={t("Quelle est la robe de {name} ?", { name })}
      titleAccent={name}
      subtitle={t("Elle colore son médaillon tant qu'il n'a pas de photo. Tu pourras la changer quand tu veux.")}
      ctaDisabled={!coat}
      onNext={() => next(false)}
      ctaTestID="horse-coat-continue"
      secondaryLabel={t("Je ne sais pas")}
      onSecondary={() => next(true)}
    >
      <View className="items-center rounded-card bg-surface py-6" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <PopOnChange value={coat}>
          <HorseMonogram name={editingHorse.name} coat={coat} size={MONOGRAM_SIZE} />
        </PopOnChange>
      </View>

      <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
        {ONBOARDING_COATS.map((c) => {
          const selected = coat === c.value;
          return (
            <TouchableOpacity
              key={c.value}
              onPress={() => {
                hapticSelection();
                updateEditingHorse({ coat: c.value });
              }}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              testID={`horse-coat-${c.value}`}
              className={`flex-row items-center gap-2 rounded-full border px-4 py-2 ${selected ? "border-primary bg-primary" : "border-border bg-surface"}`}
            >
              <View className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: coatColors(c.value).bg }} />
              <Text className={`text-subhead font-semibold ${selected ? "text-on-primary" : "text-text"}`}>{c.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </OnboardingShell>
  );
}
