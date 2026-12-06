import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import { DAY_LABELS, WEEK_DAYS_FULL } from "@/lib/dateFormat";
import { hapticSelection } from "@/lib/haptics";
import type { StripDay } from "@/planning/weekStrip";
import { t } from "@/i18n";

/** Bandeau des 7 jours de la semaine (charte Indigo Lin) ; un toucher ouvre
 * le jour dans la vue Mois. */
export function WeekStrip({ days, onSelectDay }: { days: StripDay[]; onSelectDay: (date: Date) => void }) {
  const { scheme } = useTheme();
  const cat = categoryColorsFor(scheme);
  return (
    <View className="flex-row gap-1">
      {days.map((d, i) => (
        <TouchableOpacity
          key={i}
          onPress={() => {
            hapticSelection();
            onSelectDay(d.date);
          }}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t("{day} {n}, {count} événement(s)", {
            day: WEEK_DAYS_FULL[i],
            n: d.date.getDate(),
            count: d.categories.length,
          })}
          accessibilityState={{ selected: d.isToday }}
          className={`min-h-[64px] flex-1 items-center justify-center gap-1 rounded-2xl py-2 ${d.isToday ? "bg-primary" : ""}`}
        >
          <Text className={`text-caption font-bold ${d.isToday ? "text-on-primary" : "text-muted"}`}>{DAY_LABELS[i]}</Text>
          <Text className={`font-display text-body ${d.isToday ? "text-on-primary" : "text-text"}`}>{d.date.getDate()}</Text>
          <View className="h-2 flex-row gap-1">
            {d.categories.map((c) => (
              <View key={c} className="h-2 w-2 rounded-full" style={{ backgroundColor: cat[c] }} />
            ))}
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}
