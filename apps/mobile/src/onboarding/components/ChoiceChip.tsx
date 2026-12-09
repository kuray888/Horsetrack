import { TouchableOpacity } from "react-native";
import { Text } from "@/components/AppText";
import { hapticSelection } from "@/lib/haptics";

/** Pastille de choix de l'onboarding (tes jours, l'arrêt du cheval) :
 * un toucher, 44 pt de haut. */
export function ChoiceChip({
  label,
  on,
  onPress,
  role,
  a11y,
  round = false,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  role: "radio" | "checkbox";
  a11y?: string;
  /** Pastille ronde de 44 pt (les 7 jours tiennent sur un iPhone SE). */
  round?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={() => {
        hapticSelection();
        onPress();
      }}
      accessibilityRole={role}
      accessibilityState={role === "radio" ? { selected: on } : { checked: on }}
      accessibilityLabel={a11y ?? label}
      className={`items-center justify-center rounded-full border ${round ? "h-11 w-11" : "min-h-11 px-4"} ${on ? "border-primary bg-primary" : "border-border bg-surface"}`}
    >
      <Text className={`text-subhead font-semibold ${on ? "text-on-primary" : "text-text"}`}>{label}</Text>
    </TouchableOpacity>
  );
}

