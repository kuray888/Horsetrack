import { useEffect, useState } from "react";
import { COAT_STEP_ENABLED } from "@/lib/features";
import { neoArt } from "@/horses/livingArt";
import { onboardingCoatArt } from "@/onboarding/coats";
import { IconChip } from "@/components/IconChip";
import { Animated, Easing, View, ScrollView } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Image } from "@/components/AppImage";
import { useThemeColors } from "@/theme/ThemeProvider";
import { AccentTitle, PrimaryButton, ProgressBar } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { DISCIPLINES } from "@/onboarding/options";
import { firstActionDate, type FirstActionDraft } from "@/onboarding/firstAction";
import { resultFeatures, type FeatureAccess, type OnboardingNeed } from "@/onboarding/needs";
import { APPT_META } from "@/agenda/meta";
import { ACTIVITY_META } from "@/agenda/store";
import { formatDate } from "@/lib/dateFormat";
import { hapticSuccess } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { preloadPaywallOffer } from "@/subscription/paywall";
import { supabase } from "@/lib/supabase";
import { AcquisitionQuestion } from "@/onboarding/AcquisitionQuestion";
import { t } from "@/i18n";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Coche de réussite : apparaît en grossissant (ressort), une seule fois.
 * Sans animation si « Réduire les animations » est activé. */
function SuccessBadge() {
  const colors = useThemeColors();
  const reduce = prefersReducedMotion();
  const [scale] = useState(() => new Animated.Value(reduce ? 1 : 0.4));
  const [opacity] = useState(() => new Animated.Value(reduce ? 1 : 0));
  useEffect(() => {
    if (reduce) return;
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [reduce, scale, opacity]);
  return (
    <Animated.View
      style={{ transform: [{ scale }], opacity }}
      className="h-16 w-16 items-center justify-center rounded-full bg-primary"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <MaterialCommunityIcons name="check-bold" size={28} color={colors.textOnPrimary} />
    </Animated.View>
  );
}

/** Ce qui vient d'être noté, en une ligne : « Maréchal-ferrant · 28 nov. 2026 ». */
function actionLine(action: FirstActionDraft): { icon: IconName; label: string; date: Date | null } {
  const date = firstActionDate(action);
  if (action.kind === "care") {
    return { icon: APPT_META[action.careType].icon.name as IconName, label: APPT_META[action.careType].label, date };
  }
  return { icon: ACTIVITY_META[action.activity].icon, label: ACTIVITY_META[action.activity].label, date };
}

/** Ce que Horsetrack suit pour chaque besoin coché, et à quel prix — le
 * gratuit et le Premium dits tels qu'ils sont (cf. onboarding/needs.ts). */
const FEATURE_COPY: Record<OnboardingNeed, { icon: IconName; title: string; detail: string; partialTag: string }> = {
  care: {
    icon: "bell-ring-outline",
    title: t("Ses soins"),
    detail: t("Vaccins, maréchal, véto : un rappel avant chaque rendez-vous, et son carnet de santé à jour."),
    partialTag: t("1 rappel offert · illimités avec Premium"),
  },
  training: {
    icon: "horse-variant",
    title: t("Ses séances"),
    detail: t("Planning, journal et séance en direct avec GPS et allures."),
    partialTag: "",
  },
  competition: {
    icon: "trophy-outline",
    title: t("Ses concours"),
    detail: t("Horaires, épreuves et résultats, épreuve par épreuve."),
    partialTag: t("Concours dans l'agenda offerts · épreuve par épreuve avec Premium"),
  },
  budget: {
    icon: "cash-multiple",
    title: t("Son budget"),
    detail: t("Ses dépenses notées au fil de l'eau ; avec Premium, ce qui est payé, ce qui reste à régler et la répartition."),
    partialTag: t("Dépenses de base offertes"),
  },
  team: {
    icon: "account-group-outline",
    title: t("Son équipe"),
    detail: t("Coach, groom, demi-pension ou co-propriétaire : chacun voit le planning et les soins, selon son rôle."),
    partialTag: t("1 invité par cheval offert · rôles avec Premium"),
  },
};

function accessTag(need: OnboardingNeed, access: FeatureAccess): string {
  if (access === "free") return t("Gratuit");
  if (access === "premium") return t("Avec Premium");
  return FEATURE_COPY[need].partialTag;
}

function FeatureCard({ need, access }: { need: OnboardingNeed; access: FeatureAccess }) {
  const colors = useThemeColors();
  const copy = FEATURE_COPY[need];
  const tag = accessTag(need, access);
  return (
    <View className="flex-row items-start gap-3" accessible accessibilityLabel={`${copy.title}. ${copy.detail} ${tag}`}>
      <IconChip name={copy.icon} color={colors.primary} />
      <View className="flex-1 gap-1">
        <Text className="text-subhead font-semibold text-text">{copy.title}</Text>
        <Text className="text-footnote leading-4 text-muted">{copy.detail}</Text>
        <Text className={`text-caption font-bold uppercase tracking-wide ${access === "free" ? "text-success" : "text-primary"}`}>{tag}</Text>
      </View>
    </View>
  );
}

/**
 * Résultat personnalisé de l'onboarding (1.4.0), juste avant le compte :
 * « Voici le suivi de Tornado ». Le cavalier voit son cheval, ce qu'il vient
 * de noter (coche animée, vibration de réussite) et ce que Horsetrack va
 * suivre pour lui d'après les besoins cochés, avec ce qui est gratuit et ce
 * qui est Premium. Le paywall vient après le compte.
 */
export default function Result() {
  const colors = useThemeColors();
  const { rider, horses, firstAction, needs } = useOnboarding();
  const primary = horses.find((h) => h.isPrimary) ?? horses[0];
  const coatDrawing = COAT_STEP_ENABLED && primary?.coat ? neoArt("content", onboardingCoatArt(primary.coat)) : null;
  const horseName = primary?.name?.trim() || t("ton cheval");
  const disciplineLabel = DISCIPLINES.find((d) => d.value === (primary?.discipline ?? rider.mainDiscipline))?.label ?? null;
  const action = firstAction ? actionLine(firstAction) : null;
  const careWithReminder = firstAction?.kind === "care" && firstAction.reminder;
  const [hasSession, setHasSession] = useState(false);
  const guard = useAdvanceGuard();

  // Le paywall arrive deux écrans plus loin : ses prix sont chargés dès
  // maintenant, pour qu'il s'ouvre complet.
  useEffect(() => {
    preloadPaywallOffer();
  }, []);

  useEffect(() => {
    track("onboarding_step_viewed", { step: "result", first_action: firstAction?.kind ?? "none", needs_count: needs.length });
    if (firstAction) hapticSuccess();
    supabase.auth
      .getSession()
      .then(({ data }) => setHasSession(!!data.session))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Parcours « j'ai un cheval » : le compte se crée ici, après avoir vu ce
  // qu'il va garder. Déjà connecté (parcours invité, ou session restée dans
  // le trousseau) : directement le paywall.
  async function next() {
    if (!guard.tryAdvance()) return; // double toucher : un seul écran ouvert
    const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
    router.push(data.session ? "/(onboarding)/plan" : "/(onboarding)/account");
  }

  const features = resultFeatures(needs);
  // Vraie progression : le cheval (toujours), la première action, le compte.
  const doneCount = 1 + (firstAction ? 1 : 0) + (hasSession ? 1 : 0);
  const title = t("Voici le suivi de {name}", { name: horseName });
  const subtitle = !firstAction
    ? t("Tu pourras noter son prochain soin ou sa prochaine séance depuis l'Accueil.")
    : careWithReminder
      ? t("On te prévient la veille, à 9 h. Tu n'as plus à y penser.")
      : firstAction.kind === "care"
        ? t("Son soin est noté dans son carnet de santé.")
        : t("Sa séance t'attend dans ton planning.");

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="px-5 pt-8 pb-4 gap-6" showsVerticalScrollIndicator={false}>
        <View className="gap-4">
          {firstAction ? <SuccessBadge /> : null}
          <FadeInView delay={firstAction ? 120 : 0}>
            <View className="gap-2">
              <View testID="result-title">
                <AccentTitle title={title} accent={primary?.name?.trim() || null} />
              </View>
              <Text className="text-body text-muted">{subtitle}</Text>
            </View>
          </FadeInView>
        </View>

        <FadeInView delay={200}>
          <View className="gap-4 rounded-card border border-border bg-surface p-5 shadow-card">
            <View className="flex-row items-center gap-4">
              <View
                className={`h-16 w-16 items-center justify-center overflow-hidden rounded-full ${primary?.photoUrl || !coatDrawing ? "bg-highlight" : "bg-night"}`}
              >
                {primary?.photoUrl ? (
                  <Image source={{ uri: primary.photoUrl }} style={{ width: 64, height: 64 }} contentFit="cover" />
                ) : coatDrawing ? (
                  // Le dessin de la robe choisie juste avant (écran « la robe »).
                  <Image source={coatDrawing.art} style={{ width: 64 * coatDrawing.ratio, height: 64 }} contentFit="cover" />
                ) : (
                  <MaterialCommunityIcons name="horse-variant" size={28} color={colors.primary} />
                )}
              </View>
              <View className="flex-1 gap-1">
                <Text className="text-xl font-display-bold text-text" numberOfLines={1}>
                  {horseName}
                </Text>
                {disciplineLabel ? <Text className="text-footnote text-muted">{disciplineLabel}</Text> : null}
              </View>
            </View>

            {action ? (
              <View className="flex-row items-center gap-3 rounded-card bg-highlight p-4" testID="result-first-action">
                <MaterialCommunityIcons name={action.icon} size={24} color={colors.primary} />
                <View className="flex-1 gap-1">
                  <Text className="text-subhead font-bold text-text">{action.label}</Text>
                  {action.date ? <Text className="text-footnote text-muted">{formatDate(action.date)}</Text> : null}
                </View>
                {careWithReminder ? (
                  <View className="flex-row items-center gap-1 rounded-full bg-primary px-3 py-1">
                    <MaterialCommunityIcons name="bell-ring-outline" size={16} color={colors.textOnPrimary} />
                    <Text className="text-caption font-bold text-on-primary">{t("Rappel la veille")}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </FadeInView>

        <FadeInView delay={280}>
          <View className="gap-4 rounded-card border border-border p-5" testID="result-features">
            <Text className="text-footnote font-bold uppercase tracking-wide text-link">{t("Ce que tu suis pour {name}", { name: horseName })}</Text>
            {features.map((f) => (
              <FeatureCard key={f.need} need={f.need} access={f.access} />
            ))}
          </View>
        </FadeInView>

        {/* Progression courte : la dernière case à cocher est le compte, juste
            après — l'envie de finir pousse à le créer. */}
        <FadeInView delay={340}>
          <View className="gap-3 rounded-card border border-border bg-surface p-5" testID="result-progress">
            <View className="gap-2">
              <Text className="text-footnote font-bold uppercase tracking-wide text-link">
                {t("Ton écurie · {done} sur 3", { done: doneCount })}
              </Text>
              <ProgressBar step={doneCount} total={3} />
            </View>
            {!hasSession ? (
              <View className="flex-row items-start gap-3" accessible accessibilityLabel={t("Sauvegarder ton écurie")}>
                <MaterialCommunityIcons name="checkbox-blank-circle-outline" size={24} color={colors.textMuted} />
                <View className="flex-1 gap-1">
                  <Text className="text-subhead font-semibold text-text">{t("Sauvegarder ton écurie")}</Text>
                  <Text className="text-footnote text-muted">{t("Ton compte garde tout, sur tous tes appareils.")}</Text>
                </View>
              </View>
            ) : null}
          </View>
        </FadeInView>

        <FadeInView delay={400}>
          <AcquisitionQuestion />
        </FadeInView>
      </ScrollView>

      <View className="px-5 pb-2 pt-3">
        <PrimaryButton
          testID="result-continue"
          label={hasSession ? t("Continuer") : t("Sauvegarder mon écurie")}
          onPress={() => void next()}
        />
      </View>
    </SafeAreaView>
  );
}
