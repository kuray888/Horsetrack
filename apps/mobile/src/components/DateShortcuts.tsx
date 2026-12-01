import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { hapticSelection } from "@/lib/haptics";
import { isSameDate } from "@/lib/dateFormat";
import type { DateChoice } from "@/agenda/formDefaults";

/**
 * Raccourcis de date sous un champ de date (« Aujourd'hui », « Demain »,
 * « Dans 6 sem. ») : un toucher plutôt qu'un calendrier. Le sélecteur de date
 * reste là pour tout autre jour.
 */
export function DateShortcuts({
  choices,
  value,
  onPick,
}: {
  choices: DateChoice[];
  value: Date | null;
  onPick: (date: Date) => void;
}) {
  return (
    <View className="-mt-1 flex-row flex-wrap gap-2">
      {choices.map((c) => {
        const selected = !!value && isSameDate(value, c.date);
        return (
          <TouchableOpacity
            key={c.label}
            onPress={() => {
              hapticSelection();
              onPick(c.date);
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            className={`rounded-full border px-4 py-2 ${selected ? "border-primary bg-primary" : "border-border bg-surface"}`}
          >
            <Text className={`text-subhead font-bold ${selected ? "text-on-primary" : "text-text"}`}>{c.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
