import { View, TouchableOpacity } from "react-native";
import { COAT_STEP_ENABLED, WEEK_COACH_ENABLED } from "@/lib/features";
import { Text, TextInput } from "@/components/AppText";
import { Image } from "@/components/AppImage";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { OnboardingShell } from "@/components/onboarding";
import { Field } from "@/components/Field";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { chooseAndPersistImage } from "@/lib/imagePicker";
import { useThemeColors } from "@/theme/ThemeProvider";
import { t } from "@/i18n";
import { hapticTap } from "@/lib/haptics";

const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

/** Le cheval, réduit à l'essentiel : son nom (seul champ obligatoire) et,
 * si on veut, sa photo — celle qu'on retrouve ensuite sur l'Accueil et le
 * paywall. La robe vient juste après (cf. horse-coat.tsx) ; race, âge, taille
 * et poids se complètent depuis sa fiche. */
export default function HorseBasics() {
  const steps = useOnboardingSteps();
  const colors = useThemeColors();
  const { editingHorse, updateEditingHorse } = useOnboarding();
  const canContinue = editingHorse.name.trim().length > 0;
  const guard = useAdvanceGuard();

  async function pickPhoto() {
    const uri = await chooseAndPersistImage();
    if (uri) updateEditingHorse({ photoUrl: uri });
  }

  function next() {
    // Touche « Suivant » du clavier ET bouton : une seule ouverture.
    if (canContinue && guard.tryAdvance()) router.push(
        COAT_STEP_ENABLED && !steps.short
          ? "/(onboarding)/horse-coat"
          : WEEK_COACH_ENABLED
            ? "/(onboarding)/horse-status"
            : steps.withRhythm
              ? "/(onboarding)/horse-rhythm"
              : steps.afterQuestions
      );
  }

  return (
    <OnboardingShell
      stepId="horse_basics"
      step={2}
      total={steps.total}
      overline={t("Ton cheval")}
      title={t("Comment s'appelle ton cheval ?")}
      subtitle={t("Le reste de sa fiche se complète quand tu veux.")}
      ctaDisabled={!canContinue}
      onNext={next}
      ctaTestID="horse-basics-continue"
    >
      <View className="items-center gap-2">
        <TouchableOpacity
          onPress={() => {
            hapticTap();
            pickPhoto();
          }}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={editingHorse.photoUrl ? t("Changer la photo") : t("Choisir une photo du cheval")}
          className="h-28 w-28 items-center justify-center overflow-hidden rounded-full border border-dashed border-border bg-surface"
        >
          {editingHorse.photoUrl ? (
            <Image source={{ uri: editingHorse.photoUrl }} style={{ width: 112, height: 112 }} contentFit="cover" />
          ) : (
            <MaterialCommunityIcons name="camera-plus-outline" size={28} color={colors.textMuted} />
          )}
        </TouchableOpacity>
        <Text className="text-footnote text-muted">
          {editingHorse.photoUrl ? t("Changer la photo") : t("Ajouter une photo (facultatif)")}
        </Text>
      </View>

      <Field label={t("Nom du cheval")}>
        <TextInput
          className={INPUT}
          placeholder={t("Ex : Quabar des Monts")}
          value={editingHorse.name}
          onChangeText={(name) => updateEditingHorse({ name })}
          autoCapitalize="words"
          autoCorrect={false}
          autoFocus
          returnKeyType="next"
          onSubmitEditing={next}
          testID="horse-basics-name"
        />
      </Field>
    </OnboardingShell>
  );
}
