import { useMemo } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { IconChip } from "@/components/IconChip";
import { PressableCard } from "@/components/PressableCard";
import { useTheme } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import type { Appointment, JournalEntry } from "@/agenda/store";
import { APPT_META } from "@/agenda/meta";
import type { TrainingSession } from "@/sessions/store";
import { formatWhen } from "@/today/todayFormat";
import { nextCare } from "@/today/homeDashboard";
import { t } from "@/i18n";
import type { Horse } from "@/horses/store";
import { WeekCard } from "@/today/components/WeekCard";
import type { WeekNeed } from "@/today/weekNeeds";

function useCategoryColors() {
  const { scheme } = useTheme();
  return categoryColorsFor(scheme);
}

/**
 * Haut de l'Accueil (1.4.0, décision du 2026-12-04 : un seul système de
 * progression) : « La semaine de … » avec le cheval qui réagit, puis le
 * prochain soin. Le prochain badge vit sur la fiche du cheval (avec la
 * rosette et les badges), la dernière séance dans le Planning.
 */
export function HomeDashboard({
  horseId,
  horse,
  onWeekAction,
  sessions,
  appointments,
  journal,
  streak,
  jokers,
  now,
}: {
  horseId: string;
  horseName: string;
  /** Pour « La semaine de … ». */
  horse: Horse;
  onWeekAction: (need: WeekNeed) => void;
  sessions: TrainingSession[];
  appointments: Appointment[];
  journal: JournalEntry[];
  streak: number;
  jokers: number;
  now: Date;
}) {
  const care = useMemo(() => nextCare({ horseId, appointments, now }), [horseId, appointments, now]);
  return (
    <View className="gap-3">
      <WeekCard
        horse={horse}
        sessions={sessions}
        appointments={appointments}
        journal={journal}
        streak={streak}
        jokers={jokers}
        now={now}
        onAction={onWeekAction}
      />
      {care ? <CareRow appointment={care.appointment} days={care.days} now={now} /> : null}
    </View>
  );
}

/** Prochain soin, sur toute la largeur : quoi, quand, dans combien de jours. */
function CareRow({ appointment, days, now }: { appointment: Appointment; days: number; now: Date }) {
  const cat = useCategoryColors();
  const label = APPT_META[appointment.type].label;
  const metric = days === 0 ? t("Auj.") : t("{n} j", { n: days });
  const when = formatWhen(appointment.date, appointment.time || undefined, now);
  const detail = appointment.title && appointment.title !== label ? `${when} · ${appointment.title}` : when;
  return (
    <PressableCard
      onPress={() => router.push("/(tabs)/planning")}
      accessibilityRole="button"
      accessibilityLabel={t("Prochain soin : {label}, {when}", { label, when })}
      className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card"
    >
      <IconChip name="medical-bag" color={cat.soin} size={40} />
      <View className="flex-1">
        <Text className="text-caption font-bold uppercase tracking-wider text-muted">{t("Prochain soin")}</Text>
        <Text className="text-subhead font-semibold text-text" numberOfLines={1}>
          {label}
        </Text>
        <Text className="text-caption text-muted" numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Text className="font-display text-title2" style={{ color: cat.soin }}>
        {metric}
      </Text>
    </PressableCard>
  );
}
