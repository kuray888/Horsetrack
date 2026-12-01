import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Image } from "@/components/AppImage";
import { formatDate } from "@/lib/dateFormat";
import { ACTIVITY_META, type JournalEntry } from "@/agenda/store";
import { MOOD_META } from "@/agenda/meta";
import { animateNextLayout } from "@/lib/motion";
import { STATUS_COLORS } from "@/theme/palettes";
import { t } from "@/i18n";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import { categoryOfSession } from "@/theme/categories";
import { IconChip } from "@/components/IconChip";
import { weatherIconName } from "@/lib/weatherForecast";
import { JournalVideo } from "@/agenda/components/JournalVideo";
import { CommentsButton } from "@/community/components/CommentsButton";
import { BravoButton } from "@/community/components/BravoButton";

const CARD = "rounded-card border border-border bg-surface p-4 shadow-card";

export function JournalCard({
  entry,
  expanded,
  onToggleExpand,
  onDelete,
  onEdit,
  readOnly = false,
}: {
  entry: JournalEntry;
  expanded: boolean;
  onToggleExpand: () => void;
  onDelete: () => void;
  onEdit: () => void;
  /** Souvenir écrit par quelqu'un d'autre sur un cheval partagé (cf.
   * lib/permissions.ts) : lecture et commentaires seulement. */
  readOnly?: boolean;
}) {
  const colors = useThemeColors();
  const meta = ACTIVITY_META[entry.activityType];
  const catColor = categoryColorsFor(useTheme().scheme)[categoryOfSession(entry.activityType)];
  const mood = MOOD_META[entry.mood];
  // Un souvenir se reconnaît d'abord à sa photo : elle est visible carte
  // fermée, comme dans un carnet. La météo et le ressenti ne s'affichent
  // qu'une fois (ils étaient répétés dans l'en-tête puis dans le corps).
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => {
        animateNextLayout();
        onToggleExpand();
      }}
      accessibilityRole="button"
      accessible={!expanded}
      accessibilityLabel={t("{label}, {formatDate}, ressenti {label2}{v}", { label: meta.label, formatDate: formatDate(entry.date), label2: mood.label, v: entry.notes ? `. ${entry.notes}` : "" })}
      accessibilityState={{ expanded }}
      accessibilityActions={[
        { name: "activate", label: expanded ? t("Replier") : t("Déplier") },
        ...(readOnly
          ? []
          : [
              { name: "edit", label: t("Modifier") },
              { name: "delete", label: t("Supprimer") },
            ]),
      ]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "activate") {
          animateNextLayout();
          onToggleExpand();
        } else if (readOnly) return;
        else if (e.nativeEvent.actionName === "edit") onEdit();
        else if (e.nativeEvent.actionName === "delete") onDelete();
      }}
      className={`${CARD} gap-3`}
    >
      <View className="flex-row items-center gap-3">
        <IconChip name={meta.icon} color={catColor} size={44} />
        <View className="flex-1 gap-0.5">
          <Text className="text-body font-bold text-text">{meta.label}</Text>
          <Text className="text-subhead text-muted">
            {formatDate(entry.date)} · {entry.time}
            {entry.weather ? (
              <>
                {" · "}
                <MaterialCommunityIcons
                  name={weatherIconName(entry.weather.code)}
                  size={14}
                  color={colors.textMuted}
                  accessibilityLabel={entry.weather.label}
                />
                {t(" {v}°C", { v: Math.round(entry.weather.tempC) })}
              </>
            ) : null}
          </Text>
        </View>
        <Text className="text-title2" accessibilityLabel={t("Ressenti : {label}", { label: mood.label })}>
          {mood.emoji}
        </Text>
      </View>

      {entry.photoUri ? (
        <Image
          source={{ uri: entry.photoUri }}
          style={{ width: "100%", height: 200, borderRadius: 22 }}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
      ) : null}

      {entry.videoUri ? (
        expanded ? (
          <JournalVideo uri={entry.videoUri} height={220} />
        ) : (
          <View className="flex-row items-center gap-2">
            <MaterialCommunityIcons name="play-circle" size={16} color={meta.tint} />
            <Text className="text-subhead font-semibold text-muted">{t("Vidéo")}</Text>
          </View>
        )
      ) : null}

      {entry.notes ? (
        // Légende en italique Fraunces avec un filet terracotta : un souvenir
        // se lit comme une page de carnet (charte Indigo Lin).
        <View className="border-l-4 border-accent pl-3">
          <Text className="font-display-italic text-body leading-6 text-text" numberOfLines={expanded ? undefined : 3}>
            {entry.notes}
          </Text>
        </View>
      ) : null}

      {expanded ? (
        <View className="gap-3 border-t border-border pt-3">
          <Text className="text-subhead text-muted">
            {t("Ressenti : ")}{mood.label}
            {entry.weather ? ` · ${entry.weather.label}` : ""}
          </Text>
          <BravoButton horseId={entry.horseId} targetType="journal" targetId={entry.id} author={entry} />
          <CommentsButton horseId={entry.horseId} targetType="journal" targetId={entry.id} />
          {readOnly ? null : (
            <View className="flex-row gap-2">
              <TouchableOpacity accessibilityRole="button"
                onPress={onEdit}
                activeOpacity={0.8}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-card border border-border p-3"
              >
                <MaterialCommunityIcons name="pencil-outline" size={16} color={meta.tint} />
                <Text className="text-subhead font-semibold text-text">{t("Modifier")}</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button"
                onPress={onDelete}
                activeOpacity={0.8}
                accessibilityLabel={t("Supprimer ce souvenir")}
                className="flex-row items-center justify-center gap-2 rounded-card border border-border px-4"
              >
                <MaterialCommunityIcons name="trash-can-outline" size={16} color={STATUS_COLORS.danger} />
                <Text className="text-subhead font-semibold text-danger">{t("Supprimer")}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : null}
    </TouchableOpacity>
  );
}
