import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { track } from "@/lib/analytics";
import { hapticSelection } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { ACQUISITION_SOURCES, acquisitionEventProps, type AcquisitionSource } from "./acquisition";
import { t } from "@/i18n";

/** « Comment as-tu connu Horsetrack ? » : un toucher, facultatif, jamais
 * bloquant (cf. onboarding/acquisition.ts). Le choix reste modifiable. */
export function AcquisitionQuestion() {
  const [chosen, setChosen] = useState<AcquisitionSource | null>(null);

  function choose(source: AcquisitionSource) {
    if (source === chosen) return;
    hapticSelection();
    animateNextLayout();
    setChosen(source);
    track("acquisition_source_chosen", acquisitionEventProps(source));
  }

  return (
    <View className="gap-3 rounded-card border border-border p-5" testID="result-acquisition">
      <View className="gap-1">
        <Text className="text-subhead font-semibold text-text" accessibilityRole="header">
          {t("Comment as-tu connu Horsetrack ?")}
        </Text>
        <Text className="text-footnote text-muted">{chosen ? t("Merci, ça nous aide beaucoup.") : t("Facultatif, un toucher suffit.")}</Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {ACQUISITION_SOURCES.map((s) => {
          const selected = s.id === chosen;
          return (
            <TouchableOpacity
              key={s.id}
              onPress={() => choose(s.id)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              className={`min-h-[44px] justify-center rounded-full border px-4 ${selected ? "border-primary bg-primary" : "border-border bg-surface"}`}
            >
              <Text className={`text-footnote font-semibold ${selected ? "text-on-primary" : "text-text"}`}>{s.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
