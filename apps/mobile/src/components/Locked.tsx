import { ReactNode } from "react";
import { Animated, Platform, StyleSheet, View, TouchableOpacity } from "react-native";
import { Text } from "@/components/AppText";
import { BlurView } from "expo-blur";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useSubscription } from "@/subscription/store";
import { openPaywall, useTrialConfirmed } from "@/subscription/paywall";
import type { PaywallPlacement } from "@/subscription/paywallLogic";
import { usePressScale } from "@/hooks/usePressScale";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { t } from "@/i18n";

/**
 * Gating « soft » d'un visuel premium.
 *
 * - Abonné / en essai → affiche le contenu normalement.
 * - Sinon → affiche le contenu FLOUTÉ (non interactif, illisible : les
 *   chiffres ne se devinent pas) avec un overlay verrouillé : cadenas +
 *   message + bouton qui ouvre le paywall dans le contexte de cette fonction
 *   (`placement`, cf. subscription/paywallLogic).
 *
 * Le message décrit ce que la fonction APPORTE (« Reçois une notification
 * avant le rendez-vous »), pas ce qui est interdit. Le bouton ne promet
 * « Essayer gratuitement » que si l'essai est confirmé par le store pour ce
 * compte — sinon « Découvrir Premium ».
 *
 * L'app reste navigable ; seul le visuel est bloqué.
 * Flou : expo-blur (UIVisualEffectView sur iOS), teinte suivant le mode clair
 * ou sombre de l'app. Un aperçu simplement atténué restait lisible derrière
 * le message.
 */
export function Locked({
  children,
  message,
  placement,
  feature,
  horseId,
  unlocked: unlockedOverride = false,
  preview = "blur",
}: {
  children: ReactNode;
  message: string;
  placement: PaywallPlacement;
  /** Identifiant stable de la fonction verrouillée, pour l'analytics. */
  feature: string;
  /** Cheval concerné, cité par le paywall quand c'est pertinent. */
  horseId?: string;
  /** Ouvre le contenu malgré un compte gratuit (ex. le rappel offert). */
  unlocked?: boolean;
  /** « blur » (défaut) : contenu illisible. « dim » : contenu reconnaissable,
   * atténué — quand il faut savoir CE qui est verrouillé (un cheval). */
  preview?: "blur" | "dim";
}) {
  const { isActiveOrTrialing } = useSubscription();
  const trialConfirmed = useTrialConfirmed();
  const colors = useThemeColors();
  const { scheme } = useTheme();
  const { scale, onPressIn, onPressOut } = usePressScale();
  const unlocked = isActiveOrTrialing || unlockedOverride;

  if (unlocked) return <>{children}</>;
  // Android : expo-blur n'y floute pas sans réglage expérimental, le contenu
  // resterait lisible derrière un voile ; on garde l'aperçu atténué d'avant.
  const blur = preview === "blur" && Platform.OS === "ios";

  return (
    <View className="relative overflow-hidden rounded-card">
      {/* Contenu réel en aperçu, flouté par-dessus et non interactif */}
      {/* Masqué à VoiceOver : un aperçu atténué que l'on ne peut pas utiliser
          ne doit pas être lu comme un contrôle ; le cadenas ci-dessous dit
          ce que la fonction apporte. */}
      <View
        pointerEvents="none"
        className={blur ? "opacity-60" : "opacity-30"}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {children}
      </View>

      {/* Overlay de déverrouillage */}
      <View className={`absolute inset-0 items-center justify-center gap-3 p-4 ${blur ? "" : "bg-surface/40"}`} accessible={false}>
        {blur ? (
          <BlurView
            intensity={45}
            tint={scheme === "dark" ? "dark" : "light"}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        ) : null}
        <View
          className="h-11 w-11 items-center justify-center rounded-full bg-surface"
          accessible
          accessibilityRole="image"
          accessibilityLabel={t("Réservé à Premium")}
        >
          <MaterialCommunityIcons name="lock-outline" size={20} color={colors.primary} />
        </View>
        <Text className="text-center text-subhead font-semibold text-text">{message}</Text>
        <Animated.View style={{ transform: [{ scale }] }}>
          <TouchableOpacity
            onPress={() => openPaywall(placement, { feature, horseId })}
            accessibilityRole="button"
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            activeOpacity={0.85}
            className="rounded-full bg-primary px-5 py-3"
          >
            <Text className="text-subhead font-bold text-on-primary">
              {trialConfirmed ? t("Essayer gratuitement") : t("Découvrir Premium")}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}
