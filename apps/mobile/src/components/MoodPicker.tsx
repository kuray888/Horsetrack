import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { hapticSelection } from "@/lib/haptics";
import { MOOD_META } from "@/agenda/meta";
import type { Mood } from "@/agenda/store";

/**
 * Ressenti en grands visages ronds (maquette de création) : lisibles sans mot,
 * aucun n'est culpabilisant. Même valeurs que l'ancien sélecteur à puces.
 */
export function MoodPicker({ value, onChange }: { value: Mood | null; onChange: (mood: Mood) => void }) {
  return (
    <View className="flex-row justify-between">
      {(Object.entries(MOOD_META) as [Mood, { emoji: string; label: string }][]).map(([mood, meta]) => {
        const selected = value === mood;
        return (
          <TouchableOpacity
            key={mood}
            onPress={() => {
              hapticSelection();
              onChange(mood);
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={meta.label}
            accessibilityState={{ selected }}
            className="items-center gap-1"
          >
            <View
              className={`h-16 w-16 items-center justify-center rounded-full border ${selected ? "border-2 border-primary bg-highlight" : "border-border bg-surface"}`}
            >
              <Text className="text-3xl" accessibilityElementsHidden importantForAccessibility="no">
                {meta.emoji}
              </Text>
            </View>
            <Text className={`text-caption font-semibold ${selected ? "text-primary" : "text-muted"}`}>{meta.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
