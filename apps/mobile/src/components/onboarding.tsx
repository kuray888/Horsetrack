import { speak, stopSpeaking, voiceAvailable } from "@/lib/voice";
import { setOnboardingVoice, useOnboardingVoice } from "@/onboarding/voiceStore";
import { spokenLine } from "@/onboarding/voiceLine";
import { ReactNode, useEffect, useRef, useState } from "react";
import { useThemeColors } from "@/theme/ThemeProvider";
import { IconChip } from "@/components/IconChip";
import { AccentTitle } from "@/components/AccentTitle";

export { AccentTitle };
import { Animated, KeyboardAvoidingView, Platform, View, TouchableOpacity, ScrollView } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { usePressScale } from "@/hooks/usePressScale";
import { FadeInView } from "@/components/FadeInView";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { colors } from "@/theme/colors";
import type { OnboardingStepId, Option } from "@/onboarding/options";
import { CoachMascot } from "@/components/CoachMascot";
import { track } from "@/lib/analytics";
import { hapticSelection, hapticTap } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { t } from "@/i18n";

/** Barre de progression fine en haut de chaque étape — le remplissage est
 * animé (au lieu de sauter directement à la valeur cible) plutôt que statique,
 * pour accompagner la progression dans l'onboarding comme dans le programme
 * (cf. Planning, qui réutilise ce composant pour le taux de complétion). */
export function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((step / total) * 100))) : 0;
  const [width] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(width, { toValue: pct, duration: prefersReducedMotion() ? 0 : 400, useNativeDriver: false }).start();
  }, [pct, width]);

  return (
    <View className="h-1.5 w-full overflow-hidden rounded-full bg-border">
      <Animated.View
        className="h-full rounded-full bg-primary"
        style={{ width: width.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }) }}
      />
    </View>
  );
}

/** Progression de l'onboarding (charte Indigo Lin) : un segment par étape,
 * les étapes faites en indigo, et « 2/5 » à droite. Au-delà de 8 étapes, la
 * barre continue (des segments trop fins ne se lisent plus). */
function StepProgress({ step, total }: { step: number; total: number }) {
  if (total > 8 || total < 1) return <ProgressBar step={step} total={total} />;
  return (
    <View
      className="flex-row items-center gap-3"
      accessible
      accessibilityLabel={t("Étape {step} sur {total}", { step, total })}
    >
      <View className="flex-1 flex-row gap-1">
        {Array.from({ length: total }, (_, i) => (
          <View key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-primary" : "bg-highlight"}`} />
        ))}
      </View>
      <Text className="font-display text-footnote text-muted">
        {step}/{total}
      </Text>
    </View>
  );
}

/**
 * Coque standard d'un écran d'onboarding : safe-area, bouton retour, progression,
 * titre/sous-titre, contenu défilant, et un CTA principal collé en bas.
 */
export function OnboardingShell({
  stepId,
  step,
  total,
  title,
  titleAccent,
  overline,
  subtitle,
  children,
  ctaLabel = t("Continuer"),
  ctaDisabled = false,
  onNext,
  canGoBack = true,
  secondaryLabel,
  onSecondary,
  ctaTestID,
  reaction,
}: {
  /** Identifiant stable de l'étape pour le tunnel analytics — indépendant
   * de la langue et de l'ordre des écrans (contrairement au titre et à
   * `step`, qui changent si on réordonne l'onboarding). */
  stepId: OnboardingStepId;
  step: number;
  total: number;
  title: string;
  /** Mot du titre mis en avant (charte : italique terracotta), ex. le nom
   * du cheval dans « Quelle est la robe de Gatsby ? ». */
  titleAccent?: string | null;
  /** Petit sur-titre en majuscules au-dessus du titre (« Ton cheval »). */
  overline?: string;
  subtitle?: string;
  children: ReactNode;
  ctaLabel?: string;
  ctaDisabled?: boolean;
  onNext: () => void;
  canGoBack?: boolean;
  /** Sortie douce sous le bouton (« Plus tard ») : une étape facultative ne
   * bloque jamais le parcours. */
  secondaryLabel?: string;
  onSecondary?: () => void;
  ctaTestID?: string;
  /** Réponse à l'écran d'avant (« Enchanté, Floy ! », onboarding/reactions.ts),
   * dite par la mascotte du coach. */
  reaction?: { text: string } | null;
}) {
  const tc = useThemeColors();
  // Un double toucher sur « Retour » dépilait deux écrans d'un coup.
  const lastBack = useRef(0);
  function goBack() {
    const now = Date.now();
    if (now - lastBack.current < 600) return;
    lastBack.current = now;
    router.back();
  }

  const voiceOn = useOnboardingVoice();
  const line = spokenLine(reaction?.text, title);
  useEffect(() => {
    if (!voiceOn) return;
    speak(line);
    return () => stopSpeaking();
    // Une lecture par écran (et quand on allume le son).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepId, voiceOn]);

  // Entonnoir d'onboarding : une vue par étape (cf. lib/analytics.ts).
  useEffect(() => {
    track("onboarding_step_viewed", { step: stepId, position: step, total });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepId]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pt-2">
        {canGoBack && router.canGoBack() ? (
          <TouchableOpacity
            onPress={goBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("Retour")}
            className="h-10 w-10 items-center justify-center rounded-full border border-border bg-surface"
          >
            <MaterialCommunityIcons name="chevron-left" size={24} color={tc.text} />
          </TouchableOpacity>
        ) : null}
        <View className="flex-1">
          <StepProgress step={step} total={total} />
        </View>
        {/* Gin lit l'écran à voix haute (éteint par défaut). */}
        {voiceAvailable() ? (
          <TouchableOpacity
            onPress={() => {
              const next = !voiceOn;
              setOnboardingVoice(next);
              track("onboarding_voice_toggled", { on: next });
              if (!next) stopSpeaking();
            }}
            hitSlop={8}
            accessibilityRole="switch"
            accessibilityState={{ checked: voiceOn }}
            accessibilityLabel={t("Gin lit à voix haute")}
            className="h-10 w-10 items-center justify-center rounded-full border border-border bg-surface"
          >
            <MaterialCommunityIcons name={voiceOn ? "volume-high" : "volume-off"} size={20} color={voiceOn ? tc.primary : tc.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Le bouton principal remonte au-dessus du clavier : sans ça, un champ
          qui ouvre le clavier à l'arrivée (nom du cheval) le cachait. */}
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerClassName="px-5 pt-6 pb-4 gap-5"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {reaction ? (
            <FadeInView>
              <View className="flex-row items-center gap-3" accessibilityRole="text">
                <CoachMascot size={48} talkKey={reaction.text} />
                <View className="flex-1 rounded-field bg-highlight px-4 py-2">
                  <Text className="text-subhead text-text">{reaction.text}</Text>
                </View>
              </View>
            </FadeInView>
          ) : null}
          <FadeInView>
            <View className="gap-2">
              {overline ? (
                <Text className="text-footnote font-bold uppercase tracking-widest text-accent">{overline}</Text>
              ) : null}
              <AccentTitle title={title} accent={titleAccent} typed />
              {subtitle ? <Text className="text-body text-muted">{subtitle}</Text> : null}
            </View>
          </FadeInView>
          <FadeInView delay={80}>
            <View className="gap-5">{children}</View>
          </FadeInView>
        </ScrollView>

        <View className="gap-3 px-5 pb-2 pt-3">
          <PrimaryButton testID={ctaTestID} label={ctaLabel} disabled={ctaDisabled} onPress={onNext} />
          {secondaryLabel && onSecondary ? (
            <TouchableOpacity onPress={onSecondary} hitSlop={8} className="py-1" accessibilityRole="button" testID="onboarding-secondary">
              <Text className="text-center text-subhead font-semibold text-link">{secondaryLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </KeyboardAvoidingView>
      <PickerOverlaySlot />
    </SafeAreaView>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Repère des tests de bout en bout (cf. apps/mobile/.maestro). */
  testID?: string;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={() => {
          // Retour tactile léger : le bouton principal « répond » sous le doigt.
          hapticTap();
          onPress();
        }}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        testID={testID}
        className={`min-h-[54px] items-center justify-center rounded-full px-6 py-4 ${disabled ? "bg-border" : "bg-primary"}`}
      >
        <Text
          className={`text-body font-bold ${disabled ? "text-muted" : "text-on-primary"}`}
        >
          {label}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

/** Carte d'option sélectionnable (single-select). */
export function OptionCard({
  label,
  icon,
  selected,
  onPress,
  multiple = false,
}: {
  label: string;
  icon?: { name: keyof typeof MaterialCommunityIcons.glyphMap; color: string };
  selected: boolean;
  onPress: () => void;
  /** Choix multiple : lu par VoiceOver comme une case à cocher. */
  multiple?: boolean;
}) {
  const tc = useThemeColors();
  const { scale, onPressIn, onPressOut } = usePressScale();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        activeOpacity={0.8}
        accessibilityLabel={label}
        accessibilityRole={multiple ? "checkbox" : "button"}
        accessibilityState={multiple ? { checked: selected } : { selected }}
        className={`flex-row items-center gap-3 rounded-card p-4 ${
          selected ? "border-2 border-primary bg-highlight" : "border border-border bg-surface"
        }`}
      >
        {icon ? (
          <View importantForAccessibility="no-hide-descendants">
            <IconChip name={icon.name} color={icon.color} size={36} />
          </View>
        ) : null}
        <Text className="flex-1 text-body font-semibold text-text">{label}</Text>
        <View
          className={`h-6 w-6 items-center justify-center rounded-full border-2 ${
            selected ? "border-primary bg-primary" : "border-border"
          }`}
        >
          {selected ? <MaterialCommunityIcons name="check" size={16} color={tc.textOnPrimary} /> : null}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

/** Liste de cartes single-select à partir d'une liste d'options typées. */
export function SingleSelect<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <View className="gap-3">
      {options.map((opt) => (
        <OptionCard
          key={opt.value}
          label={opt.label}
          icon={opt.icon}
          selected={value === opt.value}
          onPress={() => onChange(opt.value)}
        />
      ))}
    </View>
  );
}

/**
 * Puces multi-select (points forts / faibles, tempérament, activités de
 * repos...). `allowCustom` ajoute un champ libre pour les tags hors liste
 * suggérée — ils s'affichent ensuite comme des puces normales (retaper
 * dessus les retire, comme pour une puce de la liste qu'on désélectionne).
 */
export function MultiSelectChips({
  options,
  values,
  onToggle,
  allowCustom = false,
}: {
  options: string[];
  values: string[];
  onToggle: (value: string) => void;
  allowCustom?: boolean;
}) {
  const [customInput, setCustomInput] = useState("");
  const customValues = values.filter((v) => !options.includes(v));

  function addCustom() {
    const trimmed = customInput.trim();
    if (!trimmed || values.includes(trimmed)) return;
    onToggle(trimmed);
    setCustomInput("");
  }

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {[...options, ...customValues].map((opt) => {
          const selected = values.includes(opt);
          return (
            <TouchableOpacity
              key={opt}
              onPress={() => {
                hapticSelection();
                onToggle(opt);
              }}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              className={`rounded-full border px-4 py-3 ${
                selected ? "border-primary bg-highlight" : "border-border bg-surface"
              }`}
            >
              <Text
                className={`text-subhead font-semibold ${selected ? "text-primary" : "text-text"}`}
              >
                {/* Valeur enregistrée telle quelle, traduite à l'affichage. */}
                {t(opt)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {allowCustom ? (
        <View className="flex-row items-center gap-2">
          <TextInput
            className="flex-1 rounded-full border border-border bg-surface px-4 py-3 text-subhead text-text"
            placeholder={t("Autre (préciser)…")}
            accessibilityLabel={t("Autre (préciser)…")}
            value={customInput}
            onChangeText={setCustomInput}
            onSubmitEditing={addCustom}
            returnKeyType="done"
          />
          <TouchableOpacity
            onPress={addCustom}
            disabled={!customInput.trim()}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t("Ajouter")}
            accessibilityState={{ disabled: !customInput.trim() }}
            hitSlop={4}
            className={`h-9 w-9 items-center justify-center rounded-full ${
              customInput.trim() ? "bg-primary" : "bg-border"
            }`}
          >
            <Text className={`text-body font-bold ${customInput.trim() ? "text-on-primary" : "text-muted"}`}>
              +
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}
