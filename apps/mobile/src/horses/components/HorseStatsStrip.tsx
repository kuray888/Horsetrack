import { View } from "react-native";
import { Text } from "@/components/AppText";
import { formatDuration } from "@/lib/dateFormat";
import type { HorseStats } from "@/horses/horseStats";
import { t } from "@/i18n";

/** Bande des 4 chiffres clés sous la photo du cheval (charte Indigo Lin). */
export function HorseStatsStrip({ stats }: { stats: HorseStats }) {
  const items: { value: string; label: string; accent?: boolean }[] = [
    { value: String(stats.sessions), label: t("séances") },
    { value: formatDuration(stats.minutes), label: t("en selle") },
    { value: t("{n} sem.", { n: stats.streakWeeks }), label: t("d'affilée"), accent: stats.streakWeeks > 0 },
    { value: stats.weightKg ? `${stats.weightKg} kg` : "–", label: t("poids") },
  ];
  return (
    <View
      className="flex-row rounded-card border border-border bg-surface py-3 shadow-card"
      accessible
      accessibilityLabel={items.map((i) => `${i.value} ${i.label}`).join(", ")}
    >
      {items.map((it, i) => (
        <View key={it.label} className={`flex-1 items-center ${i > 0 ? "border-l border-border" : ""}`}>
          <Text className={`font-display text-subhead ${it.accent ? "text-link" : "text-text"}`} numberOfLines={1}>
            {it.value}
          </Text>
          <Text className="text-caption font-semibold text-muted">{it.label}</Text>
        </View>
      ))}
    </View>
  );
}
