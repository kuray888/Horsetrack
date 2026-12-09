import { useEffect, useState } from "react";
import { Modal, Platform, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from "react-native-reanimated";
import { Text } from "@/components/AppText";
import { PrimaryButton } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { CoachMascot } from "@/components/CoachMascot";
import { useThemeColors } from "@/theme/ThemeProvider";
import { TAB_ORDER, TAB_TIPS, shouldShowWelcome, tabAnchor, welcomeSlides, type TabKey } from "@/onboarding/tabTips";
import { dismissTabTip, useTabTipsState } from "@/onboarding/tabTipsStore";
import { hapticSelection, hapticSuccess } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const TAB_LABEL: Record<TabKey, () => string> = {
  today: () => t("Accueil"),
  chevaux: () => t("Chevaux"),
  planning: () => t("Planning"),
  journal: () => t("Journal"),
  profile: () => t("Profil"),
};

const MASCOT = 64;
const MASCOT_H = Math.round(MASCOT * (140 / 120));
const HALO = 64;

/**
 * Visite d'accueil (1.4.0) : à l'arrivée sur l'Accueil après l'onboarding,
 * Gin dit les grandes lignes en 4 écrans, puis (iOS) passe d'onglet en
 * onglet : le fond s'assombrit, un halo entoure l'onglet, Gin glisse
 * au-dessus et dit à quoi il sert. Une seule fois ; « Passer » visible tout
 * de suite ; jamais pour un compte existant qui met l'app à jour. À la fin,
 * les bulles des onglets sont marquées vues (Gin les a déjà dites).
 */
export function WelcomeTour({ horseName }: { horseName: string | null }) {
  const state = useTabTipsState();
  const [index, setIndex] = useState(0);
  const [tabIndex, setTabIndex] = useState<number | null>(null);
  if (!shouldShowWelcome(state)) return null;
  const slides = welcomeSlides(horseName);
  const slide = slides[index];
  const lastSlide = index === slides.length - 1;
  // La position des onglets est mesurée sur un iPhone à barre d'accueil ; sur
  // un iPhone à bouton (SE), on s'arrête aux écrans (bulles des onglets ensuite).
  const walkTabs = Platform.OS === "ios" && (initialWindowMetrics?.insets.bottom ?? 0) > 0;

  function close(completed: boolean) {
    if (completed) hapticSuccess();
    track("welcome_tour_closed", { completed, step: tabIndex === null ? index + 1 : slides.length + tabIndex + 1 });
    dismissTabTip("welcome");
    if (completed && walkTabs) TAB_ORDER.forEach((tab) => dismissTabTip(tab));
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close(false)}>
      {tabIndex !== null ? (
        <TabWalk
          index={tabIndex}
          onNext={() => {
            if (tabIndex >= TAB_ORDER.length - 1) {
              close(true);
              return;
            }
            hapticSelection();
            setTabIndex(tabIndex + 1);
          }}
          onSkip={() => close(false)}
        />
      ) : (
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
                <CoachMascot size={MASCOT} mood={lastSlide && !walkTabs ? "happy" : "neutral"} talkKey={index} />
                <Text className="font-display text-title2 text-text" accessibilityRole="header">
                  {slide.title}
                </Text>
                <Text className="text-body leading-6 text-muted">{slide.text}</Text>
              </View>
            </FadeInView>
            <PrimaryButton
              label={lastSlide ? (walkTabs ? t("Voir les onglets") : t("C'est parti")) : t("Suivant")}
              onPress={() => {
                hapticSelection();
                if (!lastSlide) setIndex(index + 1);
                else if (walkTabs) setTabIndex(0);
                else close(true);
              }}
            />
          </View>
        </View>
      )}
    </Modal>
  );
}

/** Gin au-dessus de l'onglet `index`, un halo qui pulse autour de l'onglet. */
function TabWalk({ index, onNext, onSkip }: { index: number; onNext: () => void; onSkip: () => void }) {
  const colors = useThemeColors();
  const screen = useWindowDimensions();
  // Sous les onglets natifs, la zone de sécurité de la page inclut la barre
  // d'onglets : on prend celle de l'écran (indicateur d'accueil seulement).
  const anchor = tabAnchor(index, screen, initialWindowMetrics?.insets.bottom ?? 0);
  const still = prefersReducedMotion();
  const mascotLeft = Math.min(Math.max(anchor.x - MASCOT / 2, 12), screen.width - MASCOT - 12);
  const x = useSharedValue(mascotLeft);
  const pulse = useSharedValue(0);
  const tab = TAB_ORDER[index];
  const last = index === TAB_ORDER.length - 1;

  useEffect(() => {
    x.set(still ? mascotLeft : withSpring(mascotLeft, { damping: 14, stiffness: 120 }));
  }, [mascotLeft, still, x]);
  useEffect(() => {
    if (still) return;
    pulse.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [still, pulse]);

  const mascotStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const haloStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.get() * 0.12 }], opacity: 1 - pulse.get() * 0.35 }));
  const mascotTop = anchor.y - HALO / 2 - MASCOT_H - 4;

  return (
    <View className="flex-1 bg-black/50" accessibilityViewIsModal>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: anchor.x - HALO / 2,
            top: anchor.y - HALO / 2,
            width: HALO,
            height: HALO,
            borderRadius: HALO / 2,
            borderWidth: 3,
            borderColor: colors.surface,
          },
          haloStyle,
        ]}
      />
      <View style={{ position: "absolute", left: 16, right: 16, bottom: screen.height - mascotTop + 8 }}>
        <View className="gap-3 rounded-card bg-surface p-5">
          <View className="flex-row items-center justify-between">
            <Text className="text-footnote font-semibold text-muted">
              {t("{n} sur {total}", { n: index + 1, total: TAB_ORDER.length })} · {TAB_LABEL[tab]()}
            </Text>
            <TouchableOpacity onPress={onSkip} hitSlop={12} accessibilityRole="button" className="min-h-11 justify-center">
              <Text className="text-subhead font-semibold text-muted">{t("Passer")}</Text>
            </TouchableOpacity>
          </View>
          <FadeInView key={tab}>
            <Text className="text-body leading-6 text-text">{TAB_TIPS[tab].text()}</Text>
          </FadeInView>
          <PrimaryButton label={last ? t("C'est parti") : t("Suivant")} onPress={onNext} />
        </View>
      </View>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: mascotTop }, mascotStyle]}>
        <CoachMascot size={MASCOT} mood={last ? "happy" : "neutral"} talkKey={tab} />
      </Animated.View>
    </View>
  );
}
