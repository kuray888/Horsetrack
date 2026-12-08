import { useEffect, useRef, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Text } from "@/components/AppText";
import { useThemeColors } from "@/theme/ThemeProvider";
import { hapticSelection } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { segmentOffset } from "@/lib/motionLogic";

/**
 * Sélecteur segmenté pleine largeur (44 pt, cible iOS) : la pastille blanche
 * glisse sous l'onglet choisi au lieu de sauter (Reanimated, fil
 * d'interface). L'ombre de la pastille est en style en ligne, jamais en
 * classe `shadow-card` alternée : NativeWind plante (« navigation
 * context ») quand cette classe apparaît puis disparaît au toucher.
 */
export function SegmentedControl<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
}) {
  const colors = useThemeColors();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.key === value));
  const target = segmentOffset(index, width, options.length);
  const x = useSharedValue(target.x);
  // Première mesure : la pastille se pose à sa place sans glisser.
  const placed = useRef(false);

  useEffect(() => {
    if (!placed.current || prefersReducedMotion()) {
      x.set(target.x);
      if (target.width > 0) placed.current = true;
      return;
    }
    x.set(withTiming(target.x, { duration: 240, easing: Easing.out(Easing.cubic) }));
  }, [target.x, target.width, x]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      className="flex-row gap-1 rounded-full bg-highlight p-1"
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {target.width > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: 4,
              bottom: 4,
              left: 0,
              width: target.width,
              borderRadius: 999,
              backgroundColor: colors.surface,
              shadowColor: colors.text,
              shadowOpacity: 0.12,
              shadowRadius: 3,
              shadowOffset: { width: 0, height: 1 },
            },
            pillStyle,
          ]}
        />
      ) : null}
      {options.map((o) => {
        const selected = o.key === value;
        return (
          <TouchableOpacity
            key={o.key}
            onPress={() => {
              if (!selected) hapticSelection();
              onChange(o.key);
            }}
            activeOpacity={0.85}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className="min-h-9 flex-1 items-center justify-center rounded-full"
          >
            <Text className={`text-subhead font-semibold ${selected ? "text-text" : "text-muted"}`}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
