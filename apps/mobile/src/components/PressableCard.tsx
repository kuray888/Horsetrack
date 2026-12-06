import { Animated, TouchableOpacity, type TouchableOpacityProps } from "react-native";
import { usePressScale } from "@/hooks/usePressScale";

/**
 * Carte touchable avec l'effet de pression de l'app (léger rétrécissement,
 * cf. usePressScale). Pour les cartes rendues dans une liste (`.map`), où
 * le hook ne peut pas être appelé directement. Aucun retour haptique : une
 * carte qui ouvre un écran est une navigation (cf. lib/haptics.ts).
 */
export function PressableCard({ children, onPressIn, onPressOut, activeOpacity = 0.85, ...props }: TouchableOpacityProps) {
  const press = usePressScale(0.97);
  return (
    <Animated.View style={{ transform: [{ scale: press.scale }] }}>
      <TouchableOpacity
        {...props}
        activeOpacity={activeOpacity}
        onPressIn={(e) => {
          if (!props.disabled) press.onPressIn();
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          press.onPressOut();
          onPressOut?.(e);
        }}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
}
