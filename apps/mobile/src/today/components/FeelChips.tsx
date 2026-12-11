import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { saveSessionFeel } from "@/today/checkInStore";
import { SESSION_FEELS, type SessionFeel } from "@/today/sessionFeel";
import { hapticSelection } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const FEEL_LABEL: Record<SessionFeel, () => string> = {
  easy: () => t("Facile"),
  right: () => t("Bien"),
  hard: () => t("Dur"),
};
/** Ce que Gin en fait, dit tout de suite (today/sessionFeel.ts). */
const FEEL_ANSWER: Record<SessionFeel, () => string> = {
  easy: () => t("Noté : Gin allongera un peu la prochaine séance, si c'est possible."),
  right: () => t("Noté : on garde ce rythme."),
  hard: () => t("Noté : la prochaine séance sera plus douce."),
};

/**
 * « Comment c'était ? » : Facile / Bien / Dur, un toucher, enregistré sur
 * l'appareil (today/sessionFeel.ts). Fin de séance guidée et carte de
 * récompense après « C'est fait ».
 */
export function FeelChips({ horseId, horseName, source, onChosen }: { horseId: string; horseName: string; source: "guided" | "done"; onChosen?: (f: SessionFeel) => void }) {
  const [feel, setFeel] = useState<SessionFeel | null>(null);
  function choose(value: SessionFeel) {
    hapticSelection();
    animateNextLayout();
    setFeel(value);
    saveSessionFeel(horseId, value);
    track("session_feel_given", { feel: value, source });
    onChosen?.(value);
  }
  return (
    <View className="gap-3">
      <Text className="text-center text-subhead font-semibold text-text">
        {horseName ? t("Comment c'était pour {name} ?", { name: horseName }) : t("Comment c'était ?")}
      </Text>
      <View className="flex-row gap-2" accessibilityRole="radiogroup">
        {SESSION_FEELS.map((f) => {
          const on = feel === f;
          return (
            <TouchableOpacity
              key={f}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => choose(f)}
              className={`min-h-11 flex-1 items-center justify-center rounded-full border ${on ? "border-primary bg-primary" : "border-border bg-background"}`}
            >
              <Text className={`text-subhead font-semibold ${on ? "text-on-primary" : "text-text"}`}>{FEEL_LABEL[f]()}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {feel ? <Text className="text-center text-footnote text-muted">{FEEL_ANSWER[feel]()}</Text> : null}
    </View>
  );
}
