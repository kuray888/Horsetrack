import { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";

/** Label + champ, pour les formulaires (onboarding, agenda...). */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-caption font-bold uppercase tracking-wider text-muted">{label}</Text>
      {children}
    </View>
  );
}
