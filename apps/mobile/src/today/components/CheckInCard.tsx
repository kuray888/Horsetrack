import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { FadeInView } from "@/components/FadeInView";
import { PopOnChange } from "@/components/motion";
import {
  CHECKIN_STATES,
  checkInLabel,
  checkInReply,
  todayCheckIn,
  type CheckInState,
} from "@/today/checkIn";
import { saveCheckIn, useCheckIns } from "@/today/checkInStore";
import { hapticSelection } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/**
 * « Comment va … aujourd'hui ? » (1.4.0) : une question par jour, en un
 * toucher, juste sous la semaine. La réponse dit ce qu'elle change (le coach
 * en tient compte, cf. today/checkIn.ts) ; « Il boite » mène à l'Urgence.
 * Une fois répondu, la carte tient en une ligne ; on peut changer d'avis.
 */
export function CheckInCard({
  horseId,
  horseName,
}: {
  horseId: string;
  horseName: string;
}) {
  const map = useCheckIns();
  const now = new Date();
  const answer = todayCheckIn(map, horseId, now);
  const [editing, setEditing] = useState(false);
  const showChoices = !answer || editing;

  function choose(state: CheckInState) {
    hapticSelection();
    animateNextLayout();
    setEditing(false);
    saveCheckIn(horseId, state, now);
    track("daily_checkin", { state, changed: answer !== null });
  }

  return (
    <FadeInView delay={52}>
      <View className="gap-3 rounded-card border border-border bg-surface p-5">
        <View className="flex-row items-center justify-between gap-2">
          <Text
            className="flex-1 text-body font-semibold text-text"
            accessibilityRole="header"
          >
            {answer && !editing
              ? t("{name} aujourd'hui : {state}", {
                  name: horseName,
                  state: checkInLabel(answer).toLowerCase(),
                })
              : t("Comment va {name} aujourd'hui ?", { name: horseName })}
          </Text>
          {answer && !editing ? (
            <TouchableOpacity
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                hapticSelection();
                animateNextLayout();
                setEditing(true);
              }}
            >
              <Text className="text-subhead font-semibold text-link">
                {t("Changer")}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
        {showChoices ? (
          <View
            className="flex-row flex-wrap gap-2"
            accessibilityRole="radiogroup"
          >
            {CHECKIN_STATES.map((s) => {
              const on = answer === s;
              return (
                <TouchableOpacity
                  key={s}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => choose(s)}
                  className={`min-h-11 justify-center rounded-full px-3 ${on ? "bg-primary" : "border border-border bg-background"}`}
                >
                  <Text
                    className={`text-subhead font-semibold ${on ? "text-on-primary" : "text-text"}`}
                  >
                    {checkInLabel(s)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}
        {answer && !editing ? (
          <PopOnChange value={answer}>
            <View className="gap-1" accessibilityLiveRegion="polite">
              <Text className="text-subhead text-muted">
                {checkInReply(answer, horseName)}
              </Text>
              {answer === "lame" ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => router.push("/emergency")}
                  hitSlop={8}
                  className="self-start py-1"
                >
                  <Text className="text-subhead font-semibold text-link">
                    {t("Voir l'Urgence")}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </PopOnChange>
        ) : null}
      </View>
    </FadeInView>
  );
}
