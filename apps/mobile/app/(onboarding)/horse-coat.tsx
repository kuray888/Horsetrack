import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { Image } from "@/components/AppImage";
import { router } from "expo-router";
import { OnboardingShell } from "@/components/onboarding";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { ONBOARDING_COATS, onboardingCoatArt } from "@/onboarding/coats";
import { neoArt } from "@/horses/livingArt";
import { LivingHorseArt, type LivingHorseArtHandle } from "@/horses/components/LivingHorseArt";
import { useRef } from "react";
import { hapticSelection } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const ART_HEIGHT = 168;

/**
 * La robe du cheval (maquette « Onboarding · la robe », 1.4.0) : elle dessine
 * le cheval vivant de l'Accueil, qui change sous les yeux à chaque toucher.
 * Facultative : « Je ne sais pas » garde le bai, modifiable depuis la fiche.
 */
export default function HorseCoat() {
  const steps = useOnboardingSteps();
  const { editingHorse, updateEditingHorse } = useOnboarding();
  const guard = useAdvanceGuard();
  const artRef = useRef<LivingHorseArtHandle>(null);
  const name = editingHorse.name.trim() || t("ton cheval");
  const coat = editingHorse.coat;
  const art = neoArt("content", onboardingCoatArt(coat));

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
      subtitle={t("On s'en sert pour dessiner ton cheval. Tu pourras la changer quand tu veux.")}
      ctaDisabled={!coat}
      onNext={() => next(false)}
      ctaTestID="horse-coat-continue"
      secondaryLabel={t("Je ne sais pas")}
      onSecondary={() => next(true)}
    >
      {/* Carte « nuit » du cheval vivant : le même dessin que sur l'Accueil. */}
      <View
        className="items-center overflow-hidden rounded-card bg-night py-4"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {art ? <Image source={art.backdrop} style={StyleSheet.absoluteFill} contentFit="fill" /> : null}
        {/* Le même cheval animé que sur l'Accueil : il respire, et sautille à chaque robe. */}
        <LivingHorseArt ref={artRef} key={coat ?? "bai"} mood="content" coat={onboardingCoatArt(coat)} height={ART_HEIGHT} />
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
                setTimeout(() => artRef.current?.react("touch"), 50);
              }}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              testID={`horse-coat-${c.value}`}
              className={`rounded-full border px-4 py-2 ${selected ? "border-primary bg-primary" : "border-border bg-surface"}`}
            >
              <Text className={`text-subhead font-semibold ${selected ? "text-on-primary" : "text-text"}`}>{c.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </OnboardingShell>
  );
}
