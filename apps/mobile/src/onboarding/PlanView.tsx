import { ScrollView, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { Image } from "@/components/AppImage";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { AccentTitle, PrimaryButton } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { IconChip } from "@/components/IconChip";
import { useThemeColors } from "@/theme/ThemeProvider";
import { formatDayMonth } from "@/subscription/paywallLogic";
import { MONTHS } from "@/lib/dateFormat";
import type { OnboardingPlan, PlanAction } from "./plan";
import { t } from "@/i18n";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Première action telle qu'affichée dans le plan. */
export type PlanViewAction = PlanAction & { label: string; icon: IconName; reminder: boolean };

/** Portrait du cheval, la mascotte : sa photo, sinon le dessin de sa robe. */
function HorsePortrait({ photoUrl, drawing }: { photoUrl: string | null; drawing: { art: number; ratio: number } | null }) {
  const colors = useThemeColors();
  const size = 96;
  return (
    <View
      className={`items-center justify-center overflow-hidden rounded-full border-2 border-accent ${photoUrl || !drawing ? "bg-highlight" : "bg-night"}`}
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} style={{ width: size, height: size }} contentFit="cover" />
      ) : drawing ? (
        <Image source={drawing.art} style={{ width: size * drawing.ratio, height: size }} contentFit="cover" />
      ) : (
        <MaterialCommunityIcons name="horse-variant" size={28} color={colors.primary} />
      )}
    </View>
  );
}

function ActionLine({ action, now }: { action: PlanViewAction; now: Date }) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center gap-2">
      <MaterialCommunityIcons name={action.icon} size={16} color={colors.primary} />
      <Text className="flex-1 text-footnote text-text" numberOfLines={2}>
        {action.reminder
          ? t("{label} le {date} · rappel la veille", { label: action.label, date: formatDayMonth(action.date, now) })
          : t("{label} le {date}", { label: action.label, date: formatDayMonth(action.date, now) })}
      </Text>
    </View>
  );
}

/**
 * « Le mois de … » (1.4.0) : page 1 du paywall d'onboarding. Le cheval en
 * mascotte et ses 4 prochaines semaines, tirées des réponses (cf.
 * onboarding/plan.ts) ; aucun prix ici, les formules sont sur la page
 * suivante. La sortie gratuite est visible tout de suite.
 */
export function PlanView({
  horseName,
  photoUrl,
  drawing,
  plan,
  now,
  onNext,
  onSkip,
  skipLabel,
}: {
  horseName: string | null;
  photoUrl: string | null;
  drawing: { art: number; ratio: number } | null;
  plan: OnboardingPlan<PlanViewAction>;
  now: Date;
  onNext: () => void;
  onSkip: () => void;
  skipLabel: string;
}) {
  const colors = useThemeColors();
  const name = horseName?.trim() || t("ton cheval");
  const subtitle = plan.targetFromRhythm
    ? t("D'après tes réponses : {n} jours actifs par semaine. Un jour de repos compte aussi.", { n: plan.moveTarget })
    : t("Pour commencer : {n} jours actifs par semaine, à régler quand tu veux. Un jour de repos compte aussi.", { n: plan.moveTarget });

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="gap-6 px-5 pb-4 pt-8" showsVerticalScrollIndicator={false}>
        <View className="items-center gap-4">
          <HorsePortrait photoUrl={photoUrl} drawing={drawing} />
          <FadeInView delay={80}>
            <View className="items-center gap-2">
              <Text className="text-footnote font-bold uppercase tracking-wide text-link">{t("Son plan")}</Text>
              <View testID="plan-title">
                <AccentTitle title={t("Le mois de {name}", { name })} accent={horseName?.trim() || null} />
              </View>
              <Text className="text-center text-body text-muted">{subtitle}</Text>
            </View>
          </FadeInView>
        </View>

        <FadeInView delay={160}>
          <View className="rounded-card border border-border bg-surface p-5 shadow-card" testID="plan-weeks">
            {plan.weeks.map((w, i) => {
              const label = i === 0 ? t("Cette semaine") : t("Semaine du {date}", { date: `${w.start.getDate()} ${MONTHS[w.start.getMonth()]}` });
              return (
                <View
                  key={w.start.getTime()}
                  className={`gap-2 py-3 ${i > 0 ? "border-t border-border" : ""}`}
                  accessible
                  accessibilityLabel={[
                    label,
                    t("Bouger : {n} jours", { n: plan.moveTarget }),
                    w.action ? `${w.action.label}, ${formatDayMonth(w.action.date, now)}` : "",
                  ]
                    .filter(Boolean)
                    .join(". ")}
                >
                  <View className="flex-row items-center gap-3">
                    <Text className="flex-1 text-subhead font-semibold text-text">{label}</Text>
                    <View className="flex-row items-center gap-1 rounded-full bg-highlight px-3 py-1">
                      <MaterialCommunityIcons name="horse-variant" size={16} color={colors.primary} />
                      <Text className="text-caption font-bold text-text">{t("Bouger : {n} jours", { n: plan.moveTarget })}</Text>
                    </View>
                    {plan.bronzeReachable ? <MaterialCommunityIcons name="ribbon" size={20} color={colors.accent} /> : null}
                  </View>
                  {w.action ? <ActionLine action={w.action} now={now} /> : null}
                </View>
              );
            })}
            {plan.laterAction ? (
              <View className="gap-2 border-t border-border pt-3">
                <Text className="text-subhead font-semibold text-text">{t("Ensuite")}</Text>
                <ActionLine action={plan.laterAction} now={now} />
              </View>
            ) : null}
          </View>
        </FadeInView>

        {plan.bronzeReachable ? (
          <FadeInView delay={240}>
            <View className="flex-row items-start gap-3 rounded-card border border-border p-5" testID="plan-rosette">
              <IconChip name="medal-outline" color={colors.accent} />
              <View className="flex-1 gap-1">
                <Text className="text-subhead font-semibold text-text">{t("4 semaines actives : sa rosette de bronze")}</Text>
                <Text className="text-footnote text-muted">
                  {t("Une séance, un soin ou un souvenir avec {name} dans la semaine : un ruban de plus.", { name })}
                </Text>
              </View>
            </View>
          </FadeInView>
        ) : null}
      </ScrollView>

      <View className="gap-3 px-5 pb-2 pt-3">
        <PrimaryButton testID="plan-continue" label={t("Continuer")} onPress={onNext} />
        <TouchableOpacity
          onPress={onSkip}
          accessibilityRole="button"
          testID="plan-skip"
          className="min-h-[44px] items-center justify-center"
        >
          <Text className="text-subhead font-semibold text-muted">{skipLabel}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
