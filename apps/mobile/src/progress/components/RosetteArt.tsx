import { useEffect, type ReactNode } from "react";
import Svg, { Circle, G, Path } from "react-native-svg";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { prefersReducedMotion } from "@/lib/motion";
import { ribbonDelay } from "@/lib/motionLogic";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { View } from "react-native";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import { medalColor } from "@/theme/medals";
import type { Ribbon, RibbonCat } from "@/progress/seasonRosette";

/** Places de rubans autour du médaillon : une saison compte 13 semaines au plus. */
export const ROSETTE_SLOTS = 13;

const CX = 100;
const CY = 100;
const R_IN = 50;
const R_OUT = 92;

function polar(r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
}

/** Pétale (secteur d'anneau) entre deux angles, bord extérieur arrondi. */
function wedge(a0: number, a1: number): string {
  const [x0, y0] = polar(R_IN, a0);
  const [x1, y1] = polar(R_OUT, a0);
  const [x2, y2] = polar(R_OUT, a1);
  const [x3, y3] = polar(R_IN, a1);
  return `M ${x0} ${y0} L ${x1} ${y1} A ${R_OUT} ${R_OUT} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${R_IN} ${R_IN} 0 0 0 ${x0} ${y0} Z`;
}

const AnimatedG = Animated.createAnimatedComponent(G);

/** Un ruban gagné qui apparaît à son tour (cf. ribbonDelay) : un fondu court,
 * calculé sur le fil d'interface. Sans animation : affiché tel quel. */
function RibbonReveal({ delay, animate, children }: { delay: number; animate: boolean; children: ReactNode }) {
  const opacity = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) opacity.value = withDelay(delay, withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }));
  }, [animate, delay, opacity]);
  const props = useAnimatedProps(() => ({ opacity: opacity.value }));
  return <AnimatedG animatedProps={props}>{children}</AnimatedG>;
}

/**
 * La rosette dessinée (aucune image : elle se teinte avec la palette) :
 * un pétale par ruban gagné, rayé des couleurs de ce qui a été fait cette
 * semaine-là (séance, soin, souvenir) ; les places encore libres sont « à
 * venir », discrètes, jamais un manque. Médaillon et rubans pendants aux
 * couleurs du palier (bronze, argent, or). Décorative pour VoiceOver : la
 * carte qui la porte dit tout en texte.
 */
export function RosetteArt({
  ribbons,
  tier,
  size = 168,
  animate = false,
}: {
  ribbons: Ribbon[];
  tier: number;
  size?: number;
  /** Les rubans gagnés apparaissent un par un à l'affichage (fiche du
   * cheval) ; jamais avec « Réduire les animations ». */
  animate?: boolean;
}) {
  const colors = useThemeColors();
  const cat = categoryColorsFor(useTheme().scheme);
  const catColor: Record<RibbonCat, string> = { bouger: cat.seance, soin: cat.soin, souvenir: cat.journal };
  const medal = medalColor(tier);
  const step = 360 / ROSETTE_SLOTS;
  const gap = step * 0.12;
  const shown = ribbons.slice(-ROSETTE_SLOTS);
  const reveal = animate && !prefersReducedMotion();

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size * 1.2 }}>
      <Svg width={size} height={size * 1.2} viewBox="0 0 200 240">
        {medal ? (
          <G>
            <Path d="M 78 150 L 62 232 L 74 222 L 84 236 L 96 156 Z" fill={medal} opacity={0.9} />
            <Path d="M 122 150 L 138 232 L 126 222 L 116 236 L 104 156 Z" fill={medal} opacity={0.9} />
          </G>
        ) : null}
        {Array.from({ length: ROSETTE_SLOTS }, (_, i) => {
          const a0 = i * step + gap / 2;
          const a1 = (i + 1) * step - gap / 2;
          const ribbon = shown[i];
          if (!ribbon) return <Path key={i} d={wedge(a0, a1)} fill={colors.highlight} />;
          const n = ribbon.cats.length || 1;
          const w = (a1 - a0) / n;
          return (
            <RibbonReveal key={i} animate={reveal} delay={ribbonDelay(i, shown.length)}>
              {ribbon.cats.map((c, k) => (
                <Path key={c} d={wedge(a0 + k * w, a0 + (k + 1) * w)} fill={catColor[c]} />
              ))}
            </RibbonReveal>
          );
        })}
        <Circle cx={CX} cy={CY} r={R_IN - 4} fill={medal ?? colors.surface} stroke={medal ? colors.surface : colors.border} strokeWidth={3} />
      </Svg>
      <View className="absolute items-center justify-center" style={{ left: 0, right: 0, top: (size * (CY - 18)) / 200, height: (size * 36) / 200 }}>
        <MaterialCommunityIcons name={tier >= 1 ? "horseshoe" : "horse-variant"} size={Math.round(size / 6)} color={medal ? colors.surface : colors.primary} />
      </View>
    </View>
  );
}
