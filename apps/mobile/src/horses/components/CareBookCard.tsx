import { useEffect, useMemo } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { IconChip } from "@/components/IconChip";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { APPT_META } from "@/agenda/meta";
import type { Appointment, AppointmentType } from "@/agenda/store";
import { careBookUpToDate, careStatuses, type CareStatusType } from "@/horses/careStatus";
import { careStatusLine } from "@/horses/careStatusText";
import { hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/**
 * Carnet de santé « à jour » (1.4.0) en tête de l'écran Santé : maréchal,
 * vermifuge, vaccins, dentiste, chacun avec son état et sa prochaine date,
 * et le bouton pour noter ou reprogrammer (formulaire existant de l'écran,
 * type prérempli ; le rappel s'y propose). Cf. horses/careStatus.ts.
 */
export function CareBookCard({
  horseId,
  horseName,
  appointments,
  now,
  canAdd,
  onAdd,
}: {
  horseId: string;
  horseName: string;
  appointments: Appointment[];
  now: Date;
  canAdd: boolean;
  onAdd: (type: CareStatusType) => void;
}) {
  const colors = useThemeColors();
  const statuses = useMemo(() => careStatuses({ horseId, appointments, now }), [horseId, appointments, now]);
  const upToDate = careBookUpToDate(statuses);
  const overdue = statuses.filter((s) => s.state === "overdue").length;

  useEffect(() => {
    track("care_book_viewed", { up_to_date: upToDate, overdue, tracked: statuses.filter((s) => s.state !== "none").length });
    // Une fois par écran et par état.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horseId, upToDate, overdue]);

  const title = upToDate ? t("Carnet de {name} à jour", { name: horseName }) : t("Carnet de santé de {name}", { name: horseName });

  return (
    <View className="gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <View className="flex-row items-center gap-2" accessible accessibilityRole="header" accessibilityLabel={title}>
        <MaterialCommunityIcons
          name={upToDate ? "shield-check" : "shield-outline"}
          size={20}
          color={upToDate ? colors.success : colors.textMuted}
          accessibilityElementsHidden
        />
        <Text className="flex-1 text-subhead font-semibold text-text">{title}</Text>
      </View>
      {statuses.map((s) => {
        const meta = APPT_META[s.type as AppointmentType];
        const line = careStatusLine(s);
        return (
          <View key={s.type} className="flex-row items-center gap-3">
            <IconChip name={meta.icon.name} color={meta.icon.color} size={40} />
            <View className="flex-1" accessible accessibilityLabel={`${meta.label}. ${line.detail}`}>
              <Text className="text-subhead font-semibold text-text">{meta.label}</Text>
              <Text className="text-footnote text-muted" numberOfLines={2}>
                {line.detail}
              </Text>
            </View>
            {line.ok ? (
              <MaterialCommunityIcons name="check-circle" size={24} color={colors.success} accessibilityElementsHidden />
            ) : line.action && canAdd ? (
              <TouchableOpacity
                onPress={() => {
                  hapticTap();
                  track("care_book_action", { type: s.type, state: s.state });
                  onAdd(s.type);
                }}
                hitSlop={8}
                className="min-h-11 items-center justify-center rounded-full border border-border px-3"
                accessibilityRole="button"
                accessibilityLabel={`${line.action} : ${meta.label}`}
              >
                <Text className="text-footnote font-semibold text-link">{line.action}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
