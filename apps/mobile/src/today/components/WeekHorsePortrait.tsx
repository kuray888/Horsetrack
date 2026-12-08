import { useEffect, useRef, useState } from "react";
import { Animated, Easing, TouchableOpacity, View } from "react-native";
import { Image } from "@/components/AppImage";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import type { Horse } from "@/horses/store";
import { HorseMonogram } from "@/horses/components/HorseMonogram";
import { burstFor, sparklesFor, twinkleCurve } from "@/horses/livingMotion";
import { prefersReducedMotion } from "@/lib/motion";
import { hapticTap } from "@/lib/haptics";
import { t } from "@/i18n";

export type WeekMood = "calme" | "content" | "rayonnant";

/**
 * Le cheval de « La semaine de … » (1.4.0) : c'est lui, la mascotte. Sa photo
 * ou, sans photo, son médaillon (initiale sur la couleur de sa robe, décision
 * du 2026-12-08). Il scintille d'autant plus qu'il est content, et sautille
 * avec des petits cœurs quand un besoin vient de se remplir. Tout s'arrête avec « Réduire les animations » ; décoratif pour
 * VoiceOver (le texte de la carte dit l'humeur).
 */
export function WeekHorsePortrait({
  horse,
  mood,
  filledCount,
  size,
  onAddPhoto,
}: {
  horse: Horse;
  mood: WeekMood;
  /** Besoins remplis : quand il augmente, le cheval réagit. */
  filledCount: number;
  size: number;
  /** Sans photo (propriétaire) : le portrait propose d'en ajouter une. */
  onAddPhoto?: () => void;
}) {
  const colors = useThemeColors();
  const reduced = prefersReducedMotion();
  const ring = mood === "calme" ? colors.border : colors.accent;

  // Scintillement : plus il est content, plus il y a d'étincelles.
  const [twinkle] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(twinkle, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [twinkle, reduced]);

  // Réaction : un besoin vient de se remplir (pas au premier affichage).
  const [hop] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));
  const [bursting, setBursting] = useState(false);
  const prev = useRef(filledCount);
  useEffect(() => {
    const grew = filledCount > prev.current;
    prev.current = filledCount;
    if (!grew || reduced) return;
    hop.setValue(0);
    burst.setValue(0);
    setBursting(true);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(hop, { toValue: 0, speed: 14, bounciness: 12, useNativeDriver: true }),
      ]),
      Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start(() => setBursting(false));
  }, [filledCount, reduced, hop, burst]);

  const lift = hop.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const outer = size + 8;
  const sparkles = reduced ? [] : sparklesFor(mood);

  const Wrapper = onAddPhoto ? TouchableOpacity : View;
  return (
    <Wrapper
      {...(onAddPhoto
        ? {
            onPress: () => {
              hapticTap();
              onAddPhoto();
            },
            accessibilityRole: "button" as const,
            accessibilityLabel: t("Ajoute une photo de {horseName}", { horseName: horse.name }),
          }
        : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const })}
      style={{ width: outer, height: outer }}
    >
      <Animated.View
        className="items-center justify-center rounded-full"
        style={{ width: outer, height: outer, borderWidth: 3, borderColor: ring, transform: [{ translateY: lift }] }}
      >
        {horse.photoUrl ? (
          <Image source={{ uri: horse.photoUrl }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />
        ) : (
          <HorseMonogram name={horse.name} coat={horse.coat} size={size} />
        )}
      </Animated.View>

      {sparkles.map((s, i) => {
        const opacity = twinkle.interpolate(twinkleCurve((s.delay % 2400) / 2400));
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{ position: "absolute", left: s.x * outer - s.size / 2, top: s.y * outer - s.size / 2, opacity }}
          >
            <MaterialCommunityIcons name="star-four-points" size={s.size} color={colors.accent} />
          </Animated.View>
        );
      })}

      {bursting
        ? burstFor("touch").map((b, i) => (
            <Animated.View
              key={`b${i}`}
              pointerEvents="none"
              style={{
                position: "absolute",
                left: b.x * outer - 8,
                top: b.y * outer - 8,
                opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
                transform: [
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, -36] }) },
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, 8 * b.drift] }) },
                ],
              }}
            >
              <MaterialCommunityIcons name={b.icon} size={16} color={colors.accent} />
            </Animated.View>
          ))
        : null}

      {mood === "rayonnant" ? (
        <View className="absolute -right-1 -top-1 h-7 w-7 items-center justify-center rounded-full bg-accent">
          <MaterialCommunityIcons name="star-four-points" size={16} color={colors.textOnPrimary} />
        </View>
      ) : null}
      {onAddPhoto ? (
        <View className="absolute -bottom-1 -right-1 h-7 w-7 items-center justify-center rounded-full border-2 border-surface bg-primary">
          <MaterialCommunityIcons name="camera-plus-outline" size={16} color={colors.textOnPrimary} />
        </View>
      ) : null}
    </Wrapper>
  );
}
