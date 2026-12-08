import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useThemeColors } from "@/theme/ThemeProvider";
import { medalColor } from "@/theme/medals";
import { flotSegments } from "@/progress/seasonRosette";
import { prefersReducedMotion } from "@/lib/motion";
import { ribbonDelay } from "@/lib/motionLogic";

/**
 * Un flot (la rosette des concours) dessiné, aux couleurs de son palier :
 * bronze, argent ou or, pâle tant qu'il n'est pas gagné. Aucune image : il se
 * teinte avec la palette. Décoratif (le texte de la carte dit tout).
 */
export function FlotIcon({ tier, reached, size = 28 }: { tier: number; reached: boolean; size?: number }) {
  const colors = useThemeColors();
  // En creux tant qu'il n'est pas gagné, mais déjà à son métal : on voit
  // qu'on vise le bronze, puis l'argent, puis l'or.
  const metal = medalColor(tier) ?? colors.border;
  const heart = colors.surface;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ opacity: reached ? 1 : 0.35 }}>
      <Svg width={size} height={size * 1.3} viewBox="0 0 40 52">
        <Path d="M 13 30 L 7 51 L 13 47 L 17 51 L 20 33 Z" fill={metal} opacity={0.85} />
        <Path d="M 27 30 L 33 51 L 27 47 L 23 51 L 20 33 Z" fill={metal} opacity={0.85} />
        <Circle cx={20} cy={19} r={18} fill={metal} />
        <Circle cx={20} cy={19} r={11} fill={heart} />
        <Circle cx={20} cy={19} r={5} fill={metal} />
      </Svg>
    </View>
  );
}

/** Une case de la frise, qui se remplit à son tour à l'affichage. */
function Cell({ filled, delay, color, empty }: { filled: boolean; delay: number; color: string; empty: string }) {
  const animate = filled && !prefersReducedMotion();
  const progress = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) progress.set(withDelay(delay, withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) })));
  }, [animate, delay, progress]);
  const fill = useAnimatedStyle(() => ({ opacity: progress.get(), transform: [{ scaleX: 0.4 + 0.6 * progress.get() }] }));
  return (
    <View style={{ flex: 1, height: 10, borderRadius: 999, backgroundColor: empty, overflow: "hidden" }}>
      {filled ? <Animated.View style={[{ flex: 1, borderRadius: 999, backgroundColor: color }, fill]} /> : null}
    </View>
  );
}

function Group({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 3 }}>{children}</View>;
}

/**
 * Frise du flot de la saison (décision du 2026-12-08, à la place de
 * l'anneau à 13 pétales qu'on ne lisait pas) : une case par semaine
 * active, groupées par palier, chaque groupe fermé par son flot (bronze à
 * 4, argent à 8, or à 12). Les cases gagnées se remplissent à tour de rôle
 * à l'affichage ; rien ne bouge avec « Réduire les animations ».
 */
export function FlotTrack({ ribbons }: { ribbons: number }) {
  const colors = useThemeColors();
  const segments = flotSegments(ribbons);
  const shown = Math.min(ribbons, 12);
  let index = 0;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {segments.map((seg) => (
        <View key={seg.tier} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Group>
            {Array.from({ length: 4 }, (_, i) => {
              const filled = i < seg.filled;
              const delay = filled ? ribbonDelay(index++, shown) : 0;
              return <Cell key={i} filled={filled} delay={delay} color={colors.primary} empty={colors.highlight} />;
            })}
          </Group>
          <FlotIcon tier={seg.tier} reached={seg.reached} size={22} />
        </View>
      ))}
    </View>
  );
}
