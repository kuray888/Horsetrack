import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { IconChip } from "@/components/IconChip";
import { Image } from "@/components/AppImage";
import { colors } from "@/theme/colors";
import { formatDate } from "@/lib/dateFormat";
import type { ActivityEntry } from "@/agenda/activity";
import { LIST_PAGE_SIZE, ShowMoreButton } from "@/components/ShowMoreButton";
import { t, LOCALE } from "@/i18n";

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

  // Carnet de vie : une frise par mois, un point de la couleur de l'événement.
  const groups: { key: string; label: string; items: ActivityEntry[] }[] = [];
  for (const entry of shown) {
    const key = `${entry.date.getFullYear()}-${entry.date.getMonth()}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(entry);
    else groups.push({ key, label: entry.date.toLocaleDateString(LOCALE, { month: "long", year: "numeric" }), items: [entry] });
  }

  return (
    <View className="gap-2">
      {groups.map((g) => (
        <View key={g.key} className="gap-2">
          <Text className="mt-2 px-1 text-caption font-bold uppercase tracking-wider text-muted" accessibilityRole="header">
            {g.label}
          </Text>
          {g.items.map((entry) => (
            <View key={entry.id} className="flex-row gap-3">
              <View className="items-center pt-5" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <View className="h-3 w-3 rounded-full" style={{ backgroundColor: entry.iconColor }} />
                <View className="mt-1 w-0.5 flex-1 bg-border" />
              </View>
              <View className="mb-1 flex-1 overflow-hidden rounded-card border border-border bg-surface">
                {entry.photoUri ? <Image source={{ uri: entry.photoUri }} style={{ width: "100%", height: 120 }} contentFit="cover" /> : null}
                <View className="flex-row items-center gap-3 p-4">
                  <IconChip name={entry.icon} color={entry.iconColor} size={36} />
                  <View className="flex-1 gap-1">
                    <Text className="text-subhead font-bold text-text">{entry.title}</Text>
                    {entry.subtitle ? (
                      <Text className={entry.photoUri ? "font-display-italic text-footnote text-muted" : "text-caption text-muted"} numberOfLines={2}>
                        {entry.photoUri ? `« ${entry.subtitle} »` : entry.subtitle}
                      </Text>
                    ) : null}
                  </View>
                  <Text className="text-caption text-muted">{formatDate(entry.date)}</Text>
                </View>
              </View>
            </View>
          ))}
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
