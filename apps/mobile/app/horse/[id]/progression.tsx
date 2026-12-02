import { useEffect, useMemo, useState } from "react";
import { challengeLine, challengeNext, challengeTierName } from "@/progress/challengeText";
import { streakSummary } from "@/lib/progress";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { useLocalSearchParams } from "expo-router";
import Svg, { Polyline, Rect, Circle } from "react-native-svg";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useWeight } from "@/horses/weightStore";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { categoryColorsFor } from "@/theme/palettes";
import { monthChallenge } from "@/progress/monthChallenge";
import { barHeights, comparePeriods, linePoints, regularity, weeklySeries, weightTrend } from "@/progress/series";
import { track } from "@/lib/analytics";
import { t, LOCALE } from "@/i18n";
import { SubScreenHeader } from "@/components/SubScreenHeader";

const CARD = "rounded-card bg-surface p-5 shadow-card";
const WEEKS = 12;
const CHART_H = 72;

function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? t("{h} h {m} min", { h, m }) : t("{m} min", { m });
}

/**
 * Progression du cheval (cf. docs/progression-cheval.md, J1) : régularité,
 * charge de travail et poids sur 12 semaines, calculés sur ce qui est déjà
 * dans l'app. Graphiques en SVG maison, chacun avec son résumé pour VoiceOver.
 */
export default function HorseProgressionScreen() {
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { horses } = useHorses();
  const { sessions } = useSessions();
  const { appointments, journal } = useAgenda();
  const { scheme } = useTheme();
  const cat = categoryColorsFor(scheme);
  const { measurements } = useWeight();
  const horse = horses.find((h) => h.id === id);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    track("horse_progress_viewed");
  }, []);

  const now = useMemo(() => new Date(), []);
  const points = useMemo(() => (horse ? weeklySeries(sessions, horse.id, now, WEEKS) : []), [sessions, horse, now]);
  const reg = useMemo(() => regularity(points), [points]);
  // Série : la même que l'Accueil et la fiche (séances, repos, soins et
  // souvenirs, fer porte-bonheur compris) — pas les seules séances, sinon le
  // même cheval affichait deux séries différentes.
  const streakWeeks = useMemo(
    () => (horse ? streakSummary({ horseId: horse.id, sessions, appointments, journal, now }).current : 0),
    [horse, sessions, appointments, journal, now]
  );
  const cmp = useMemo(() => comparePeriods(points, 4), [points]);
  const weights = useMemo(
    () => (horse ? measurements.filter((m) => m.horseId === horse.id).map((m) => ({ date: m.date, weightKg: m.weightKg })) : []),
    [measurements, horse]
  );
  const challenge = useMemo(
    () => (horse ? monthChallenge({ horseId: horse.id, sessions, appointments, journal, now }) : null),
    [horse, sessions, appointments, journal, now]
  );
  const trend = useMemo(() => weightTrend(weights, now, 3), [weights, now]);

  if (!horse) {
    return (
      <Screen>
        <SubScreenHeader title={t("Progression")} />
        <View className={`${CARD} items-center gap-2`}>
          <MaterialCommunityIcons name="horse-variant" size={28} color={colors.textMuted} />
          <Text className="text-subhead text-muted">{t("Ce cheval est introuvable.")}</Text>
        </View>
      </Screen>
    );
  }

  const totalSessions = points.reduce((a, p) => a + p.sessions, 0);
  const bars = barHeights(points.map((p) => p.minutes), CHART_H);
  const barW = width > 0 ? width / points.length : 0;
  const sorted = [...weights].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(-12);
  const line = width > 0 ? linePoints(sorted.map((w) => w.weightKg), width, 56) : [];

  const regularityText = t("{a} semaines sur {n} avec au moins une séance", { a: reg.activeWeeks, n: reg.totalWeeks });
  // Comparaison douce : montrée seulement quand elle est stable ou en hausse.
  const compareText =
    cmp.deltaPct === null || cmp.deltaPct < 0
      ? t("{m} sur les 4 dernières semaines", { m: formatMinutes(cmp.current) })
      : t("{m} sur les 4 dernières semaines, {d} % par rapport aux 4 d'avant", {
          m: formatMinutes(cmp.current),
          d: `${cmp.deltaPct > 0 ? "+" : ""}${cmp.deltaPct}`,
        });

  return (
    <Screen>
      <FadeInView>
        <SubScreenHeader
          title={t("Progression de {name}", { name: horse.name })}
          subtitle={t("Les {n} dernières semaines, d'après tes séances faites.", { n: WEEKS })}
        />
      </FadeInView>

      {challenge ? (
        <FadeInView delay={20}>
          <View
            className={`${CARD} gap-4`}
            accessible
            accessibilityLabel={`${t("Défi du mois : {n} jours actifs sur {m}", { n: challenge.count, m: challenge.target })}. ${challengeLine(challenge)}`}
          >
            <View className="flex-row items-center gap-4">
              <View style={{ width: 84, height: 84 }} className="items-center justify-center">
                <Svg width={84} height={84} viewBox="0 0 84 84" style={{ position: "absolute" }}>
                  <Circle cx={42} cy={42} r={34} stroke={colors.highlight} strokeWidth={9} fill="none" />
                  {challenge.count > 0 ? (
                  <Circle
                      cx={42}
                      cy={42}
                      r={34}
                      stroke={cat.seance}
                      strokeWidth={9}
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={`${(2 * Math.PI * 34 * Math.min(challenge.count, challenge.target)) / challenge.target} ${2 * Math.PI * 34}`}
                      transform="rotate(-90 42 42)"
                    />
                  ) : null}
                </Svg>
                <Text className="font-display text-title3 text-text">
                  {challenge.count}/{challenge.target}
                </Text>
              </View>
              <View className="flex-1 gap-1">
                <Text className="font-display text-title3 text-text">
                  {t("Défi de {month}", { month: now.toLocaleDateString(LOCALE, { month: "long" }) })}
                </Text>
                <Text className="text-subhead text-muted">
                  {challenge.done
                    ? t("Palier or atteint, bravo à vous deux.")
                    : challenge.tier > 0
                      ? t("Palier {tier} atteint ! {line}", {
                          tier: challengeTierName(challenge.tier - 1),
                          line: challengeNext(challenge),
                        })
                      : t("Bronze à 4 jours, argent à 8, or à 12 avec {name}. Une séance, un soin, un souvenir ou un jour de repos comptent.", {
                          name: horse.name,
                        })}
                </Text>
              </View>
            </View>
            <View className="flex-row flex-wrap gap-1" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {challenge.days.map((d, i) => (
                <View
                  key={i}
                  className={`h-8 w-8 items-center justify-center rounded-xl ${d === "active" || d === "rest" ? "" : "bg-highlight"}`}
                  style={d === "active" ? { backgroundColor: `${cat.seance}66` } : d === "rest" ? { backgroundColor: `${cat.repos}66` } : undefined}
                >
                  <Text className={`text-caption font-bold ${d === "active" || d === "rest" ? "text-text" : "text-muted"}`}>{i + 1}</Text>
                </View>
              ))}
            </View>
          </View>
        </FadeInView>
      ) : null}

      {totalSessions === 0 && !trend ? (
        <FadeInView delay={40}>
          <View className={`${CARD} items-center gap-3`}>
            <MaterialCommunityIcons name="chart-line" size={28} color={colors.textMuted} />
            <Text className="text-center text-subhead text-muted">
              {t("Rien à montrer pour l'instant. Note tes séances comme faites, et la courbe apparaît ici.")}
            </Text>
          </View>
        </FadeInView>
      ) : (
        <>
          <FadeInView delay={40}>
            <View className={`${CARD} gap-3`} accessible accessibilityLabel={`${t("Régularité")} : ${regularityText}`}>
              <Text className="text-body font-semibold text-text">{t("Régularité")}</Text>
              <Text className="text-subhead text-muted">{regularityText}</Text>
              {streakWeeks > 1 ? (
                <Text className="text-footnote font-semibold text-primary">
                  {t("{n} semaines d'affilée", { n: streakWeeks })}
                </Text>
              ) : null}
            </View>
          </FadeInView>

          <FadeInView delay={80}>
            <View className={`${CARD} gap-3`} accessible accessibilityLabel={`${t("Temps de travail par semaine")} : ${compareText}`}>
              <Text className="text-body font-semibold text-text">{t("Temps de travail par semaine")}</Text>
              <Text className="text-subhead text-muted">{compareText}</Text>
              <View onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} style={{ height: CHART_H }}>
                {width > 0 ? (
                  <Svg width={width} height={CHART_H} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    {bars.map((h, i) => (
                      <Rect
                        key={points[i].weekStart.toISOString()}
                        x={i * barW + 2}
                        y={CHART_H - h}
                        width={Math.max(1, barW - 4)}
                        height={h}
                        rx={3}
                        fill={i === bars.length - 1 ? colors.primary : colors.accent}
                        opacity={h === 0 ? 0 : 1}
                      />
                    ))}
                  </Svg>
                ) : null}
              </View>
            </View>
          </FadeInView>

          {trend ? (
            <FadeInView delay={120}>
              <View
                className={`${CARD} gap-3`}
                accessible
                accessibilityLabel={t("Poids : {kg} kg, {d} kg en 3 mois", { kg: trend.lastKg, d: `${trend.deltaKg > 0 ? "+" : ""}${trend.deltaKg}` })}
              >
                <Text className="text-body font-semibold text-text">{t("Poids")}</Text>
                <Text className="text-subhead text-muted">
                  {t("{kg} kg, {d} kg en 3 mois", { kg: trend.lastKg, d: `${trend.deltaKg > 0 ? "+" : ""}${trend.deltaKg}` })}
                </Text>
                {line.length > 1 ? (
                  <Svg width={width} height={56} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Polyline
                      points={line.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill="none"
                      stroke={colors.accent}
                      strokeWidth={2}
                      strokeLinejoin="round"
                    />
                    <Circle cx={line[line.length - 1].x} cy={line[line.length - 1].y} r={4} fill={colors.primary} />
                  </Svg>
                ) : null}
              </View>
            </FadeInView>
          ) : null}
        </>
      )}
    </Screen>
  );
}
