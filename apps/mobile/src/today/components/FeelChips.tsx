import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { saveHorseAfter, saveSessionFeel, saveWorkOn } from "@/today/checkInStore";
import { WORK_ON_CHOICES } from "@/today/workOn";
import { SKILL_LABEL, type Skill } from "@/coach/exerciseSkills";
import { HORSE_AFTER, SESSION_FEELS, type HorseAfter, type SessionFeel } from "@/today/sessionFeel";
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
/** « Et {cheval}, après la séance ? » : 2e toucher (today/sessionFeel.ts). */
const AFTER_LABEL: Record<HorseAfter, () => string> = {
  fit: () => t("En forme"),
  stiff: () => t("Raide"),
  tired: () => t("Fatigué"),
  lame: () => t("Il boite"),
};
const AFTER_ANSWER: Record<HorseAfter, () => string> = {
  fit: () => t("Noté : tout va bien."),
  stiff: () => t("Noté : demain, une séance légère."),
  tired: () => t("Noté : demain, une séance légère."),
  lame: () => t("Noté : pas de séance tant qu'il boite. Si ça ne passe pas, appelle ton vétérinaire."),
};
const FEEL_ANSWER: Record<SessionFeel, () => string> = {
  easy: () => t("Noté : Gin allongera un peu la prochaine séance, si c'est possible."),
  right: () => t("Noté : on garde ce rythme."),
  hard: () => t("Noté : la prochaine séance sera plus douce."),
};

/**
 * « Comment c'était ? » : Facile / Bien / Dur, un toucher, enregistré sur
 * l'appareil (today/sessionFeel.ts). Fin de séance guidée et carte de
 * récompense après « C'est fait ». En fin de séance guidée (`askWorkOn`),
 * puis « Ce qui a coincé ? » (today/workOn.ts), facultatif : Gin le travaille
 * d'abord dans les séances suivantes.
 */
export function FeelChips({
  horseId,
  horseName,
  source,
  onChosen,
  onInteract,
  askWorkOn = false,
}: {
  horseId: string;
  horseName: string;
  source: "guided" | "done";
  onChosen?: (f: SessionFeel) => void;
  /** Une réponse donnée (la carte de récompense relance son délai). */
  onInteract?: () => void;
  askWorkOn?: boolean;
}) {
  const [feel, setFeel] = useState<SessionFeel | null>(null);
  const [after, setAfter] = useState<HorseAfter | null>(null);
  function chooseAfter(value: HorseAfter) {
    hapticSelection();
    animateNextLayout();
    setAfter(value);
    onInteract?.();
    saveHorseAfter(horseId, value);
    track("session_horse_after_given", { state: value, source });
    // Il boite : laisser le temps de lire et de toucher « Urgence ».
    if (value !== "lame" && feel) onChosen?.(feel);
  }
  // undefined = pas encore répondu ; null = « Rien de spécial ».
  const [workOn, setWorkOn] = useState<Skill | null | undefined>(undefined);
  function chooseWorkOn(value: Skill | null) {
    hapticSelection();
    animateNextLayout();
    setWorkOn(value);
    saveWorkOn(horseId, value);
    track("session_work_on_given", { skill: value ?? "none", source });
  }
  function choose(value: SessionFeel) {
    hapticSelection();
    animateNextLayout();
    setFeel(value);
    onInteract?.();
    saveSessionFeel(horseId, value);
    track("session_feel_given", { feel: value, source });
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
      {feel ? (
        <View className="gap-2 pt-1">
          <Text className="text-center text-subhead font-semibold text-text">
            {horseName ? t("Et {name}, après la séance ?", { name: horseName }) : t("Et ton cheval, après la séance ?")}
          </Text>
          <View className="flex-row flex-wrap justify-center gap-2" accessibilityRole="radiogroup">
            {HORSE_AFTER.map((h) => {
              const on = after === h;
              return (
                <TouchableOpacity
                  key={h}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => chooseAfter(h)}
                  className={`min-h-11 justify-center rounded-full px-4 ${on ? "bg-primary" : "bg-highlight"}`}
                >
                  <Text className={`text-footnote font-semibold ${on ? "text-on-primary" : "text-text"}`}>{AFTER_LABEL[h]()}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {after ? <Text className="text-center text-footnote text-muted">{AFTER_ANSWER[after]()}</Text> : null}
          {after === "lame" ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                hapticSelection();
                router.push("/emergency");
              }}
              className="min-h-11 flex-row items-center justify-center gap-2"
            >
              <Text className="text-subhead font-semibold text-danger">{t("Urgence : les signes et ton vétérinaire")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
      {feel && after && askWorkOn ? (
        <View className="gap-2 pt-1">
          <Text className="text-center text-subhead font-semibold text-text">{t("Ce qui a coincé ?")}</Text>
          <View className="flex-row flex-wrap justify-center gap-2" accessibilityRole="radiogroup">
            {[...WORK_ON_CHOICES, null].map((sk) => {
              const on = workOn === sk;
              return (
                <TouchableOpacity
                  key={sk ?? "none"}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => chooseWorkOn(sk)}
                  className={`min-h-11 justify-center rounded-full px-4 ${on ? "bg-primary" : "bg-highlight"}`}
                >
                  <Text className={`text-footnote font-semibold ${on ? "text-on-primary" : "text-text"}`}>{sk ? SKILL_LABEL[sk]() : t("Rien de spécial")}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {workOn ? (
            <Text className="text-center text-footnote text-muted">
              {t("Noté : Gin le travaillera d'abord dans les prochaines séances.")}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
