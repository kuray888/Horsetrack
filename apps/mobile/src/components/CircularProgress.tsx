import { ReactNode, useEffect, useState } from "react";
import { Animated, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { prefersReducedMotion } from "@/lib/motion";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  /** Progression entre 0 et 1 */
  progress: number;
  size?: number;
  strokeWidth?: number;
  /** Couleurs du thème, obligatoires : un défaut écrit en dur ignorerait la palette. */
  trackColor: string;
  progressColor: string;
  children?: ReactNode;
};

export function CircularProgress({
  progress,
  size = 150,
  strokeWidth = 14,
  trackColor,
  progressColor,
  children,
}: Props) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));

  // Anime le remplissage de l'anneau (apparition + tout changement de valeur),
  // au lieu de sauter directement à la valeur cible. `useNativeDriver: false` car
  // strokeDashoffset n'est pas une propriété animable par le native driver.
  const [animatedProgress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(animatedProgress, {
      toValue: clamped,
      duration: prefersReducedMotion() ? 0 : 400,
      useNativeDriver: false,
    }).start();
  }, [clamped, animatedProgress]);

  const strokeDashoffset = animatedProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg
        width={size}
        height={size}
        style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={progressColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeLinecap="round"
          strokeDashoffset={strokeDashoffset}
        />
      </Svg>
      <View style={{ alignItems: "center", justifyContent: "center" }}>{children}</View>
    </View>
  );
}
