import { useState } from "react";
import { Modal, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { useThemeColors } from "@/theme/ThemeProvider";
import { shouldShowWelcome, welcomeSlides } from "@/onboarding/tabTips";
import { dismissTabTip, useTabTipsState } from "@/onboarding/tabTipsStore";
import { hapticSelection, hapticSuccess } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/**
 * Visite d'accueil (1.4.0) : à l'arrivée sur l'Accueil après l'onboarding,
 * 4 petits écrans disent les grandes lignes de l'app (la semaine, le « + »,
 * la semaine préparée, la progression). Une seule fois ; « Passer » visible
 * tout de suite ; jamais pour un compte existant qui met l'app à jour. Les
 * bulles des onglets viennent après.
 */
export function WelcomeTour({ horseName }: { horseName: string | null }) {
  const colors = useThemeColors();
  const state = useTabTipsState();
  const [index, setIndex] = useState(0);
  if (!shouldShowWelcome(state)) return null;
  const slides = welcomeSlides(horseName);
  const slide = slides[index];
  const last = index === slides.length - 1;

  function close(completed: boolean) {
    if (completed) hapticSuccess();
    track("welcome_tour_closed", { completed, step: index + 1 });
    dismissTabTip("welcome");
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close(false)}>
      <View className="flex-1 justify-end bg-black/40 px-4 pb-10">
        <View className="gap-4 rounded-card bg-surface p-6" accessibilityViewIsModal>
          <View className="flex-row items-center justify-between">
            <View className="flex-row gap-2" accessibilityLabel={t("Écran {n} sur {total}", { n: index + 1, total: slides.length })}>
              {slides.map((_, i) => (
                <View key={i} className={`h-2 rounded-full ${i === index ? "w-6 bg-primary" : "w-2 bg-border"}`} />
              ))}
            </View>
            <TouchableOpacity onPress={() => close(false)} hitSlop={12} accessibilityRole="button" className="min-h-11 justify-center">
              <Text className="text-subhead font-semibold text-muted">{t("Passer")}</Text>
            </TouchableOpacity>
          </View>
          <FadeInView key={index}>
            <View className="gap-3">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-highlight">
                <MaterialCommunityIcons name={slide.icon as never} size={24} color={colors.primary} />
              </View>
              <Text className="font-display text-title2 text-text" accessibilityRole="header">
                {slide.title}
              </Text>
              <Text className="text-body leading-6 text-muted">{slide.text}</Text>
            </View>
          </FadeInView>
          <PrimaryButton
            label={last ? t("C'est parti") : t("Suivant")}
            onPress={() => {
              if (last) {
                close(true);
                return;
              }
              hapticSelection();
              setIndex(index + 1);
            }}
          />
        </View>
      </View>
    </Modal>
  );
}
