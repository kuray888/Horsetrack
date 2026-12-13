import { useEffect, useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { prefersReducedMotion } from "@/lib/motion";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { Image } from "@/components/AppImage";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { AccentTitle, PrimaryButton } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { IconChip } from "@/components/IconChip";
import { HorseMonogram } from "@/horses/components/HorseMonogram";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import { SESSION_META } from "@/lib/sessionContent";
import { exerciseById } from "@/coach/exerciseLibrary";
import type { WeekPlan, WeekPlanDay } from "@/coach/weekPlan";
import { formatDuration } from "@/lib/dateFormat";
import { LOCALE, t } from "@/i18n";

const dayLabel = (d: Date) => {
  const s = d.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const CHECK_STEP_MS = 450;

/** Les lignes se cochent une à une (le plafond de FadeInView les
 * écraserait) ; toutes d'un coup avec « Réduire les animations ». */
function RevealChecks({ checks, color }: { checks: string[]; color: string }) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? checks.length : 0));
  useEffect(() => {
    if (shown >= checks.length) return;
    const id = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 300 : CHECK_STEP_MS);
    return () => clearTimeout(id);
  }, [shown, checks.length]);
  return (
    <View className="gap-2" accessible accessibilityLabel={checks.join(". ")}>
      {checks.map((c, i) => (
        <View key={c} className="flex-row items-center gap-3" style={{ opacity: i < shown ? 1 : 0.25 }}>
          <MaterialCommunityIcons name={i < shown ? "check-circle" : "circle-outline"} size={20} color={color} />
          <Text className="flex-1 text-subhead text-text">{c}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * « Sa première semaine » (1.4.0, coach de la semaine) : page 1 du paywall
 * d'onboarding quand le cheval peut travailler. Les séances de sa semaine,
 * préparées pour les jours et le temps du cavalier ; la première en détail,
 * offerte. Aucun prix ici (page 2) ; sortie gratuite visible tout de suite.
 */
export function FirstWeekView({
  horseName,
  photoUrl,
  coat,
  plan,
  first,
  checks = [],
  nextProgram = null,
  onNext,
  onSkip,
  skipLabel,
}: {
  horseName: string;
  photoUrl: string | null;
  coat: string | null;
  plan: Extract<WeekPlan, { status: "ok" }>;
  first: Extract<WeekPlanDay, { kind: "session" }>;
  /** « Ce qu'on a pris en compte » (onboarding/firstWeek.ts, firstWeekChecks). */
  checks?: string[];
  /** Le programme choisi par son objectif (horse-goal.tsx), s'il y en a un. */
  nextProgram?: { title: string; competition: boolean } | null;
  onNext: () => void;
  onSkip: () => void;
  skipLabel: string;
}) {
  const colors = useThemeColors();
  const cat = categoryColorsFor(useTheme().scheme);
  const name = horseName.trim() || t("ton cheval");
  const exercises = first.suggestion.exerciseIds.map((id) => exerciseById(id)).filter((e): e is NonNullable<typeof e> => !!e);
  const sessions = plan.days.filter((d) => d.kind === "session").length;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="gap-6 px-5 pb-4 pt-8" showsVerticalScrollIndicator={false}>
        <View className="items-center gap-4">
          <View className="items-center justify-center overflow-hidden rounded-full border-2 border-accent" style={{ width: 84, height: 84 }}>
            {photoUrl ? (
              <Image source={{ uri: photoUrl }} style={{ width: 80, height: 80 }} contentFit="cover" />
            ) : (
              <HorseMonogram name={horseName} coat={coat} size={80} />
            )}
          </View>
          <FadeInView delay={80}>
            <View className="items-center gap-2">
              <Text className="text-footnote font-bold uppercase tracking-wide text-link">{t("Sa première semaine")}</Text>
              <View testID="first-week-title">
                <AccentTitle title={t("La semaine de {name}", { name })} accent={horseName.trim() || null} />
              </View>
              <Text className="text-center text-body text-muted">
                {sessions === 1
                  ? t("1 séance préparée pour tes jours, ton temps et sa forme. Un jour de repos compte aussi.")
                  : t("{n} séances préparées pour tes jours, ton temps et sa forme. Un jour de repos compte aussi.", { n: sessions })}
              </Text>
            </View>
          </FadeInView>
        </View>

        {/* Coché une ligne après l'autre : ce que la semaine a pris en compte. */}
        {checks.length > 0 ? <RevealChecks checks={checks} color={colors.success} /> : null}

        <FadeInView delay={160}>
          <View className="gap-3 rounded-card border border-border bg-surface p-5 shadow-card" testID="first-week-days">
            {plan.days.map((d) => {
              if (d.kind === "past") return null;
              const label =
                d.kind === "session"
                  ? `${SESSION_META[d.suggestion.sessionType!].title} · ${formatDuration(d.suggestion.durationMin)}`
                  : d.kind === "competition"
                    ? t("Concours")
                    : d.kind === "planned"
                      ? t("Déjà prévu")
                      : t("Repos");
              const isFirst = d.date.getTime() === first.date.getTime();
              return (
                <View key={d.date.getTime()} className="gap-2" accessible accessibilityLabel={`${dayLabel(d.date)}, ${label}${isFirst ? `, ${t("Offerte")}` : ""}`}>
                  <View className="flex-row items-center gap-3">
                    {d.kind === "session" ? (
                      <IconChip name="horse-variant" color={cat.seance} size={36} />
                    ) : (
                      <View className="h-9 w-9 items-center justify-center">
                        <MaterialCommunityIcons name={d.kind === "planned" ? "calendar-check" : d.kind === "competition" ? "trophy-outline" : "sleep"} size={20} color={colors.textMuted} />
                      </View>
                    )}
                    <View className="flex-1">
                      <Text className={`text-subhead ${d.kind === "session" ? "font-semibold text-text" : "text-muted"}`}>{dayLabel(d.date)}</Text>
                      <Text className="text-footnote text-muted" numberOfLines={1}>
                        {label}
                      </Text>
                    </View>
                    {isFirst ? (
                      <View className="rounded-full bg-highlight px-2">
                        <Text className="text-caption font-bold text-link">{t("Offerte")}</Text>
                      </View>
                    ) : null}
                  </View>
                  {isFirst ? (
                    <View className="ml-12 gap-2 rounded-field bg-highlight p-3">
                      {exercises.map((e) => (
                        <View key={e.id} className="gap-1">
                          <Text className="text-footnote font-semibold text-text">{e.title.replace(/\*\*/g, "")}</Text>
                          <Text className="text-footnote text-muted" numberOfLines={3}>
                            {e.description.replace(/\*\*/g, "")}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </FadeInView>
        {/* Et après cette semaine : le programme (décision du 2026-12-11, la fonction mise en avant). */}
        <FadeInView delay={160}>
          <View className="flex-row items-start gap-3 rounded-card bg-surface p-5 shadow-card">
            <IconChip name="calendar-star" color={colors.primary} />
            <View className="flex-1 gap-1">
              <Text className="text-subhead font-semibold text-text">
                {nextProgram ? t("Et ensuite : {program}", { program: nextProgram.title }) : t("Et ensuite : son programme")}
              </Text>
              <Text className="text-subhead leading-5 text-muted">
                {nextProgram?.competition
                  ? t("Note la date du concours : Gin prépare chaque semaine de {name} jusqu'au jour J.", { name })
                  : nextProgram
                    ? t("6 semaines préparées pour {name}, avec de nouveaux exercices chaque semaine.", { name })
                    : t("Après cette semaine, Gin peut préparer un programme de 6 semaines pour {name}, avec de nouveaux exercices chaque semaine.", { name })}
              </Text>
            </View>
          </View>
        </FadeInView>
        {/* D'où viennent les règles de Gin, et son indépendance (comme les sources du coach). */}
        <Text className="px-1 text-center text-footnote text-muted">
          {t("Repères tirés de l'IFCE, des Galops FFE et du RESPE. Horsetrack est indépendant : ni la FFE ni l'IFCE ne l'éditent.")}
        </Text>
      </ScrollView>

      <View className="gap-3 px-5 pb-2 pt-3">
        <PrimaryButton testID="first-week-continue" label={t("Continuer")} onPress={onNext} />
        <TouchableOpacity onPress={onSkip} accessibilityRole="button" testID="first-week-skip" className="min-h-[44px] items-center justify-center">
          <Text className="text-subhead font-semibold text-muted">{skipLabel}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
