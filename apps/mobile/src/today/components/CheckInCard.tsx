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
import { saveCheckIn, saveDiscomfort, useCheckIns, useDiscomforts } from "@/today/checkInStore";
import { DISCOMFORT_ZONES, activeDiscomfort, discomfortLine, zoneLabel, type DiscomfortZone } from "@/today/discomfort";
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
  const gene = activeDiscomfort(useDiscomforts(), horseId, now);
  const askWhere = (answer === "stiff" || answer === "lame") && !gene;

  function noteZone(zone: DiscomfortZone | null) {
    hapticSelection();
    animateNextLayout();
    saveDiscomfort(horseId, zone, now);
    track(zone ? "discomfort_noted" : "discomfort_cleared", zone ? { zone } : {});
  }
  const [editing, setEditing] = useState(false);
  // La phrase de réponse se lit juste après avoir répondu ; ensuite la carte
  // tient en une ligne (Accueil plus court), sauf s'il boite.
  const [justAnswered, setJustAnswered] = useState(false);
  const showChoices = !answer || editing;

  function choose(state: CheckInState) {
    hapticSelection();
    animateNextLayout();
    setEditing(false);
    setJustAnswered(true);
    saveCheckIn(horseId, state, now);
    track("daily_checkin", { state, changed: answer !== null });
  }

  return (
    <FadeInView delay={52}>
      <View className={`gap-3 rounded-card border border-border bg-surface ${answer && !editing ? "px-5 py-4" : "p-5"}`}>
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
        {answer && !editing && (justAnswered || answer === "lame") ? (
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
        {/* « Où ? » : la gêne dure jusqu'à « C'est passé », le coach allège. */}
        {askWhere ? (
          <View className="gap-2">
            <Text className="text-footnote font-semibold text-muted">{t("Où ? (facultatif)")}</Text>
            <View className="flex-row flex-wrap gap-2">
              {DISCOMFORT_ZONES.map((z) => (
                <TouchableOpacity
                  key={z}
                  accessibilityRole="button"
                  onPress={() => noteZone(z)}
                  className="min-h-11 justify-center rounded-full border border-border bg-background px-3"
                >
                  <Text className="text-footnote font-semibold text-text">{zoneLabel(z)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}
        {gene ? (
          <View className="flex-row items-center gap-3 rounded-field bg-highlight px-4 py-3" accessibilityLiveRegion="polite">
            <Text className="flex-1 text-footnote text-text">{discomfortLine(gene.zone, gene.days)}</Text>
            <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={() => noteZone(null)}>
              <Text className="text-footnote font-semibold text-link">{t("C'est passé")}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </FadeInView>
  );
}
