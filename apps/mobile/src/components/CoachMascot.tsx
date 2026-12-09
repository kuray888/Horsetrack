import { useEffect } from "react";
import { View } from "react-native";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useThemeColors } from "@/theme/ThemeProvider";
import { MASCOT_COLORS as C } from "@/theme/mascot";
import { prefersReducedMotion } from "@/lib/motion";

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedPath = Animated.createAnimatedComponent(Path);

export type MascotMood = "neutral" | "happy" | "sleepy";

/**
 * La mascotte du coach (1.4.0, choix de l'utilisateur du 2026-12-09) : une
 * tête de cheval palomino dessinée en SVG, vivante sans être bavarde — elle
 * respire, cligne des yeux, et parle en sautillant quand `talkKey` change
 * (une nouvelle phrase, une réussite). Trois humeurs : neutre,
 * contente (yeux plissés), endormie (repos). Tout sur le fil natif ;
 * immobile avec « Réduire les animations ». Décorative : la phrase est dite
 * à côté, VoiceOver ne la voit pas.
 */
export function CoachMascot({
  size = 64,
  mood = "neutral",
  talkKey,
}: {
  size?: number;
  mood?: MascotMood;
  /** Change à chaque nouvelle phrase : la bouche parle ~1 s et la tête sautille. */
  talkKey?: string | number;
}) {
  const colors = useThemeColors();
  const breath = useSharedValue(0);
  const blink = useSharedValue(1);
  const mouth = useSharedValue(0);
  const hop = useSharedValue(0);
  const still = prefersReducedMotion();

  useEffect(() => {
    if (still) return;
    breath.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true));
    blink.set(
      withRepeat(
        withSequence(withDelay(3200, withTiming(0.1, { duration: 70 })), withTiming(1, { duration: 110 }), withDelay(900, withTiming(1, { duration: 1 }))),
        -1,
        false
      )
    );
  }, [still, breath, blink]);

  useEffect(() => {
    if (still || talkKey === undefined) return;
    const beat = withSequence(withTiming(1, { duration: 130 }), withTiming(0.25, { duration: 150 }));
    mouth.set(withSequence(beat, beat, beat, beat, withTiming(0, { duration: 140 })));
    hop.set(withSequence(withTiming(-1, { duration: 140, easing: Easing.out(Easing.quad) }), withSpring(0, { damping: 6, stiffness: 180 })));
  }, [talkKey, still, mouth, hop]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: hop.get() * size * 0.12 - breath.get() * size * 0.02 }, { scale: 1 + breath.get() * 0.015 }],
  }));
  const eyeProps = useAnimatedProps(() => ({ ry: 7.5 * blink.get() }));
  const mouthProps = useAnimatedProps(() => ({ ry: 0.8 + mouth.get() * 4.5, opacity: mouth.get() > 0.05 ? 1 : 0 }));
  const smileProps = useAnimatedProps(() => ({ opacity: mouth.get() > 0.05 ? 0 : 1 }));

  const eyes =
    mood === "happy" ? (
      <G stroke={C.eye} strokeWidth={3.2} strokeLinecap="round" fill="none">
        <Path d="M37 64 Q44 56 51 64" />
        <Path d="M69 64 Q76 56 83 64" />
      </G>
    ) : mood === "sleepy" ? (
      <G stroke={C.eye} strokeWidth={3} strokeLinecap="round" fill="none">
        <Path d="M37 63 Q44 68 51 63" />
        <Path d="M69 63 Q76 68 83 63" />
      </G>
    ) : (
      <G>
        <AnimatedEllipse cx={44} cy={63} rx={6.2} fill={C.eye} animatedProps={eyeProps} />
        <AnimatedEllipse cx={76} cy={63} rx={6.2} fill={C.eye} animatedProps={eyeProps} />
        <Circle cx={46.2} cy={60} r={2.1} fill={C.eyeShine} />
        <Circle cx={78.2} cy={60} r={2.1} fill={C.eyeShine} />
      </G>
    );

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size * (140 / 120) }}>
      <Animated.View style={bodyStyle}>
        <Svg width={size} height={size * (140 / 120)} viewBox="0 0 120 140">
          {/* Oreilles */}
          <Path d="M33 40 L23 8 Q27 3 35 11 L48 33 Z" fill={C.coat} />
          <Path d="M33 34 L27 13 Q29 11 33 15 L42 31 Z" fill={C.earInner} />
          <Path d="M87 40 L97 8 Q93 3 85 11 L72 33 Z" fill={C.coatShade} />
          <Path d="M87 34 L93 13 Q91 11 87 15 L78 31 Z" fill={C.earInner} />
          {/* Tête, avec l'ombre du côté droit */}
          <Path d="M60 22 C87 22 99 41 97 63 C96 78 92 88 90 98 C88 110 78 118 60 118 C42 118 32 110 30 98 C28 88 24 78 23 63 C21 41 33 22 60 22 Z" fill={C.coat} />
          <Path d="M60 22 C87 22 99 41 97 63 C96 78 92 88 90 98 C89 104 86 108 82 111 C86 92 87 70 83 50 C80 36 72 26 60 22 Z" fill={C.coatShade} opacity={0.45} />
          {/* Toupet de crinière */}
          <Path d="M42 30 Q48 10 58 20 Q62 6 70 18 Q78 10 80 28 Q72 34 62 30 Q50 36 42 30 Z" fill={C.mane} />
          <Path d="M58 20 Q60 28 62 30 Q56 32 52 31 Q56 26 58 20 Z" fill={C.maneShade} />
          {/* Liste blanche, du front aux naseaux */}
          <Path d="M53 34 Q60 27 67 34 Q63 52 63 70 Q64 84 67 96 Q60 102 53 96 Q56 84 57 70 Q57 52 53 34 Z" fill={C.blaze} />
          {/* Yeux et joues */}
          {eyes}
          <Circle cx={33} cy={80} r={6} fill={C.blush} opacity={0.35} />
          <Circle cx={87} cy={80} r={6} fill={C.blush} opacity={0.35} />
          {/* Bout du nez */}
          <Path d="M33 100 C33 88 46 84 60 84 C74 84 87 88 87 100 C87 114 76 124 60 124 C44 124 33 114 33 100 Z" fill={C.muzzle} />
          <Ellipse cx={50} cy={102} rx={3.2} ry={4.2} fill={C.nostril} />
          <Ellipse cx={70} cy={102} rx={3.2} ry={4.2} fill={C.nostril} />
          <AnimatedPath d="M52 112 Q60 118 68 112" stroke={C.mouth} strokeWidth={2.6} strokeLinecap="round" fill="none" animatedProps={smileProps} />
          <AnimatedEllipse cx={60} cy={114} rx={5.5} fill={C.mouth} animatedProps={mouthProps} />
          {/* Licol indigo (couleur du thème), boucles terracotta */}
          <G stroke={colors.primary} strokeWidth={4.5} strokeLinecap="round" fill="none">
            <Path d="M34 42 Q28 64 34 86" />
            <Path d="M86 42 Q92 64 86 86" />
            <Path d="M34 86 Q60 94 86 86" />
          </G>
          <Circle cx={34} cy={86} r={3.8} fill={colors.accent} />
          <Circle cx={86} cy={86} r={3.8} fill={colors.accent} />
        </Svg>
      </Animated.View>
    </View>
  );
}
