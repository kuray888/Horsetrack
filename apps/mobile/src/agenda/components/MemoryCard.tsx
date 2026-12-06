import { useEffect, useMemo, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { Image } from "@/components/AppImage";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { FadeInView } from "@/components/FadeInView";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { ACTIVITY_META, useAgenda } from "@/agenda/store";
import { pickMemory } from "@/agenda/memories";
import { useFreeTier } from "@/subscription/useFreeTier";
import { useSubscription } from "@/subscription/store";
import { useEngagementSlot } from "@/today/EngagementSlot";
import { readJson, writeJson } from "@/lib/localStore";
import { formatDate } from "@/lib/dateFormat";
import { MEMORIES_ENABLED } from "@/lib/features";
import { hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const DISMISSED_KEY = "memories_dismissed_v1";

/** « Il y a un an, … » sur l'Accueil (cf. agenda/memories.ts). */
export function MemoryCard() {
  const colors = useThemeColors();
  const { horses } = useHorses();
  const { journal } = useAgenda();
  const freeTier = useFreeTier();
  const { loading } = useSubscription();
  const [dismissed, setDismissed] = useState<ReadonlySet<string> | null>(null);

  useEffect(() => {
    if (!MEMORIES_ENABLED) return;
    let cancelled = false;
    void readJson<string[]>(DISMISSED_KEY, []).then((list) => {
      if (!cancelled) setDismissed(new Set(list));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const memory = useMemo(() => {
    // Abonnement pas encore lu : on ne sait pas encore ce que le journal affiche.
    if (!MEMORIES_ENABLED || !dismissed || loading) return null;
    return pickMemory({
      journal,
      horses: horses.map((h) => ({ id: h.id, shared: !!h.sharedRole })),
      cutoff: freeTier.historyCutoff,
      dismissed,
    });
  }, [journal, horses, freeTier.historyCutoff, dismissed, loading]);

  const shown = useEngagementSlot("memory", memory !== null);
  const memoryId = memory?.entry.id;
  useEffect(() => {
    if (shown && memory) track("memory_viewed", { years: memory.years, months: memory.months, photo: !!memory.entry.photoUri });
    // Une fois par souvenir affiché.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, memoryId]);

  if (!shown || !memory) return null;
  const { entry } = memory;
  const horse = horses.find((h) => h.id === entry.horseId);
  const when =
    memory.years === 1 ? t("Il y a un an") : memory.years > 1 ? t("Il y a {n} ans", { n: memory.years }) : t("Il y a un mois");
  const what = ACTIVITY_META[entry.activityType]?.label;

  function dismiss() {
    track("memory_dismissed", { years: memory!.years, months: memory!.months });
    const next = new Set(dismissed ?? []);
    next.add(entry.id);
    setDismissed(next);
    void writeJson(DISMISSED_KEY, [...next].slice(-200));
  }

  return (
    <FadeInView delay={40}>
      <TouchableOpacity
        activeOpacity={0.9}
        accessibilityRole="button"
        accessibilityLabel={`${when}, ${horse?.name ?? ""}, ${formatDate(entry.date)}. ${entry.notes}`}
        accessibilityHint={t("Ouvre le journal")}
        onPress={() => {
          hapticTap();
          track("memory_opened", { years: memory.years, months: memory.months });
          router.navigate({ pathname: "/(tabs)/journal", params: horse ? { horse: horse.id } : {} });
        }}
        className="gap-3 rounded-card border border-border bg-surface p-4 shadow-card"
      >
        <View className="flex-row items-start gap-2">
          <View className="flex-1 gap-1">
            <Text className="text-caption font-bold uppercase tracking-wide text-link">{when}</Text>
            <Text className="text-body font-display text-text" numberOfLines={1}>
              {horse ? `${horse.name} · ${formatDate(entry.date)}` : formatDate(entry.date)}
            </Text>
          </View>
          <TouchableOpacity onPress={dismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("Masquer")}>
            <MaterialCommunityIcons name="close" size={20} color={colors.textMuted} accessibilityElementsHidden />
          </TouchableOpacity>
        </View>
        {entry.photoUri ? (
          <Image source={{ uri: entry.photoUri }} style={{ width: "100%", height: 180, borderRadius: 16 }} contentFit="cover" accessibilityIgnoresInvertColors />
        ) : null}
        {entry.notes.trim() ? (
          <Text className="text-subhead leading-5 text-text" numberOfLines={3}>
            {entry.notes}
          </Text>
        ) : what ? (
          <Text className="text-subhead text-muted">{what}</Text>
        ) : null}
      </TouchableOpacity>
    </FadeInView>
  );
}
