import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { colors } from "@/theme/colors";
import { formatDate } from "@/lib/dateFormat";
import type { ActivityEntry } from "@/agenda/activity";
import { LIST_PAGE_SIZE, ShowMoreButton } from "@/components/ShowMoreButton";
import { t } from "@/i18n";

/** Liste chronologique en lecture seule (séances, soins, journal, dépenses…)
 * — même rendu que l'ancien horse-history-modal.tsx, extrait pour être
 * partagé entre lui et le Horse Hub (cf. plan Phase 3 Étape 2). `limit`
 * tronque l'affichage (aperçu du Hub) sans changer les données passées.
 * Sans `limit` (historique complet), la liste s'affiche par pages de
 * LIST_PAGE_SIZE : un cheval suivi depuis deux ans a des centaines
 * d'entrées, et tout rendre d'un coup figeait l'écran à l'ouverture. */
export function ActivityFeed({
  entries,
  limit,
  emptyMessage,
}: {
  entries: ActivityEntry[];
  limit?: number;
  emptyMessage: string;
}) {
  const [visibleCount, setVisibleCount] = useState(LIST_PAGE_SIZE);
  const shown = entries.slice(0, limit ?? visibleCount);
  const hidden = limit === undefined ? Math.max(0, entries.length - visibleCount) : 0;

  if (shown.length === 0) {
    return (
      <View className="items-center gap-2 rounded-card border border-border bg-surface p-6 shadow-card">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-border">
          <MaterialCommunityIcons name="history" size={22} color={colors.textMuted} />
        </View>
        <Text className="text-center text-footnote text-muted">{emptyMessage}</Text>
      </View>
    );
  }

  return (
    <View className="gap-2">
      {shown.map((entry) => (
        <View key={entry.id} className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
          <View className="h-10 w-10 items-center justify-center rounded-full bg-highlight">
            <MaterialCommunityIcons name={entry.icon} size={18} color={entry.iconColor} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-footnote font-bold text-text">{entry.title}</Text>
            {entry.subtitle ? (
              <Text className="text-caption text-muted" numberOfLines={1}>
                {entry.subtitle}
              </Text>
            ) : null}
          </View>
          <Text className="text-caption text-muted">{formatDate(entry.date)}</Text>
        </View>
      ))}
      {hidden > 0 ? (
        <ShowMoreButton
          hidden={hidden}
          label={t("Afficher {v} événements plus anciens", { v: Math.min(hidden, LIST_PAGE_SIZE) })}
          onPress={() => setVisibleCount((n) => n + LIST_PAGE_SIZE)}
        />
      ) : null}
    </View>
  );
}
