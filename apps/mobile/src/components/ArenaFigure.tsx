import { useEffect } from "react";
import { View } from "react-native";
import Svg, { Path, Rect, Text as SvgText } from "react-native-svg";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { useThemeColors } from "@/theme/ThemeProvider";
import { ARENA, ARENA_LETTERS, FIGURES, type ArenaFigureId } from "@/coach/arenaFigures";
import { prefersReducedMotion } from "@/lib/motion";
import { t } from "@/i18n";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const FIGURE_LABEL: Record<ArenaFigureId, () => string> = {
  track: () => t("Sur la piste"),
  circle: () => t("Sur un cercle"),
  lunge: () => t("En longe, sur un cercle"),
  eight: () => t("Sur un huit de chiffre"),
  serpentine: () => t("Sur une serpentine"),
  diagonal: () => t("Changement de main par la diagonale"),
  poles: () => t("Avec des barres au sol sur la piste"),
};

const PAD = 24;
const DRAW_MS = 2600;

/**
 * Exercice dessiné (1.4.0) : la carrière de 20 × 40 m avec ses lettres, le
 * tracé en pointillés et, par-dessus, le même tracé qui se dessine en boucle
 * (Reanimated, sur le fil natif). « Réduire les animations » : le tracé est
 * montré entier, immobile. Le texte de l'exercice reste la référence ; la
 * figure est dite à VoiceOver en une phrase.
 */
export function ArenaFigure({
  figure,
  compact = false,
  still = false,
}: {
  figure: ArenaFigureId;
  /** Vignette (onglet Coach, liste de la bibliothèque) : sans lettres ni cadre. */
  compact?: boolean;
  /** Tracé entier, immobile : les vignettes d'une longue liste ne s'animent
   * pas toutes à la fois (seule celle qu'on ouvre s'anime). */
  still?: boolean;
}) {
  const colors = useThemeColors();
  const { path, length, marks } = FIGURES[figure];
  const offset = useSharedValue(still || prefersReducedMotion() ? 0 : length);

  useEffect(() => {
    if (still || prefersReducedMotion()) {
      offset.set(0);
      return;
    }
    offset.set(length);
    offset.set(withRepeat(withDelay(400, withTiming(0, { duration: DRAW_MS, easing: Easing.inOut(Easing.cubic) })), -1, false));
  }, [figure, length, offset, still]);

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: offset.get() }));

  return (
    <View
      className={compact ? "" : "rounded-card border border-border bg-surface p-3"}
      accessible
      accessibilityRole="image"
      accessibilityLabel={FIGURE_LABEL[figure]()}
    >
      <Svg width="100%" style={{ aspectRatio: (ARENA.width + PAD * 2) / (ARENA.height + PAD * 2) }} viewBox={`${-PAD} ${-PAD} ${ARENA.width + PAD * 2} ${ARENA.height + PAD * 2}`}>
        <Rect x={0} y={0} width={ARENA.width} height={ARENA.height} rx={8} fill={colors.highlight} stroke={colors.border} strokeWidth={2} />
        {(compact ? [] : ARENA_LETTERS).map(({ letter, x, y }) => (
          <SvgText
            key={letter}
            x={x === 0 ? -12 : x === ARENA.width ? ARENA.width + 12 : x}
            y={y === 0 ? -8 : y === ARENA.height ? ARENA.height + 18 : y + 5}
            fontSize={14}
            fontWeight="600"
            fill={colors.textMuted}
            textAnchor="middle"
          >
            {letter}
          </SvgText>
        ))}
        {marks ? <Path d={marks} stroke={colors.accent} strokeWidth={6} strokeLinecap="round" /> : null}
        <Path d={path} stroke={colors.primary} strokeOpacity={0.3} strokeWidth={3} strokeDasharray="6 8" fill="none" />
        <AnimatedPath
          d={path}
          stroke={colors.primary}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          strokeDasharray={[length, length]}
          animatedProps={animatedProps}
        />
      </Svg>
    </View>
  );
}
