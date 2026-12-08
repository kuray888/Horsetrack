import { useEffect, useMemo } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { medalColor } from "@/theme/medals";
import { seasonRosette } from "@/progress/seasonRosette";
import { carnetLine, rosetteProgressLine, seasonShort, seasonTitle } from "@/progress/rosetteText";
import { RosetteArt } from "@/progress/components/RosetteArt";
import { track } from "@/lib/analytics";
import { HEALTH_APPOINTMENT_TYPES } from "@/lib/progress";
import { t } from "@/i18n";

type SessionLike = { horseId: string | null; date: Date; completed: boolean; activityType: string };
type AppointmentLike = { horseId: string | null; date: Date; type: string };
type JournalLike = { horseId: string | null; date: Date; photoUri?: string | null };

/**
 * Rosette de la saison, au centre de la fiche du cheval (1.4.0, cf.
 * progress/seasonRosette.ts) : elle s'enrichit d'un ruban par semaine active,
 * passe bronze, argent puis or, et rejoint la vitrine en fin de saison. En
 * pied, ce que le carnet du cheval a accumulé (tout, pas seulement ce que
 * le gratuit affiche : ce sont des totaux). Toucher : la progression.
 */
export function RosetteCard({
  horseId,
  horseName,
  sessions,
  appointments,
  journal,
  now = new Date(),
  linkToProgression = true,
}: {
  horseId: string;
  horseName: string;
  sessions: SessionLike[];
  appointments: AppointmentLike[];
  journal: JournalLike[];
  now?: Date;
  /** Faux sur l'écran Progression lui-même (le lien y ramènerait). */
  linkToProgression?: boolean;
}) {
  const colors = useThemeColors();
  const r = useMemo(() => seasonRosette({ horseId, sessions, appointments, journal, now }), [horseId, sessions, appointments, journal, now]);
  const carnet = useMemo(() => {
    const mine = journal.filter((j) => j.horseId === horseId);
    return carnetLine({
      care: appointments.filter((a) => a.horseId === horseId && HEALTH_APPOINTMENT_TYPES.has(a.type) && a.date <= now).length,
      memories: mine.length,
      photos: mine.filter((j) => !!j.photoUri).length,
    });
  }, [horseId, appointments, journal, now]);

  useEffect(() => {
    track("rosette_viewed", { ribbons: r.ribbons.length, tier: r.tier, past: r.past.length });
    // Une fois par cheval et par palier.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horseId, r.tier]);

  const title = seasonTitle(r.season.quarter, r.season.year);
  const progress = rosetteProgressLine(r.ribbons.length, r.tier, r.nextTierAt);

  return (
    <View className="gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <TouchableOpacity
        activeOpacity={0.85}
        disabled={!linkToProgression}
        onPress={() => router.push(`/horse/${horseId}/progression`)}
        className="flex-row items-center gap-4"
        accessibilityRole={linkToProgression ? "button" : undefined}
        accessibilityLabel={`${title}, ${horseName}. ${progress}`}
        accessibilityHint={linkToProgression ? t("Ouvre la progression du cheval") : undefined}
      >
        <RosetteArt ribbons={r.ribbons} tier={r.tier} size={120} animate />
        <View className="flex-1 gap-1">
          <Text className="text-caption font-bold uppercase tracking-wide text-muted">{t("Saison en cours")}</Text>
          <Text className="font-display text-title3 text-text">{title}</Text>
          <Text className="text-footnote text-muted">{progress}</Text>
          <Text className="text-caption text-muted">{t("Une semaine active, un ruban : séance, repos, soin ou souvenir.")}</Text>
        </View>
      </TouchableOpacity>

      {r.past.length > 0 ? (
        <View className="gap-2">
          <Text className="text-caption font-bold uppercase tracking-wide text-muted">{t("Vitrine")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {r.past.slice(0, 8).map((p) => {
              const medal = medalColor(p.tier);
              const label = seasonShort(p.quarter, p.year);
              return (
                <View
                  key={`${p.year}-${p.quarter}`}
                  className="flex-row items-center gap-2 rounded-full border border-border px-3 py-1"
                  accessible
                  accessibilityLabel={`${label}, ${p.ribbons === 1 ? t("1 ruban") : t("{n} rubans", { n: p.ribbons })}`}
                >
                  <MaterialCommunityIcons name={medal ? "medal" : "circle-outline"} size={16} color={medal ?? colors.textMuted} />
                  <Text className="text-caption font-semibold text-text">
                    {label} · {p.ribbons}
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {carnet ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push(`/horse/${horseId}/historique`)}
          className="flex-row items-center gap-2 border-t border-border pt-3"
          accessibilityRole="button"
          accessibilityLabel={`${t("Le carnet de {name}", { name: horseName })} : ${carnet}`}
          accessibilityHint={t("Ouvre le Carnet de vie")}
        >
          <MaterialCommunityIcons name="book-open-variant" size={20} color={colors.primary} accessibilityElementsHidden />
          <View className="flex-1">
            <Text className="text-footnote font-semibold text-text">{t("Le carnet de {name}", { name: horseName })}</Text>
            <Text className="text-caption text-muted">{carnet}</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} accessibilityElementsHidden />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
