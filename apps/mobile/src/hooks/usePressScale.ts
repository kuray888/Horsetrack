import { useState } from "react";
import { Animated } from "react-native";

/**
 * Effet de pression "physique" (léger rétrécissement) à coupler avec
 * `activeOpacity` sur un `TouchableOpacity` — rend les interactions plus
 * tactiles que le simple fondu d'opacité. Même API `Animated` native que
 * FadeInView (Reanimated sert aux gestes et enchaînements, cf.
 * components/motion.tsx).
 */
export function usePressScale(activeScale = 0.96) {
  const [scale] = useState(() => new Animated.Value(1));

  function onPressIn() {
    Animated.spring(scale, { toValue: activeScale, useNativeDriver: true, speed: 50, bounciness: 0 }).start();
  }
  function onPressOut() {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }).start();
  }

  return { scale, onPressIn, onPressOut };
}
