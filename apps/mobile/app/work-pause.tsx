import { useMemo, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Text } from "@/components/AppText";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { ModalHeader } from "@/components/ModalHeader";
import { CoachMascot } from "@/components/CoachMascot";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton, SingleSelect } from "@/components/onboarding";
import { EmptyStateButton } from "@/components/EmptyStateButton";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { generateInjuryId } from "@/horses/injuries";
import { saveWorkPause } from "@/today/checkInStore";
import { needsVet, pausePlan, sinceDate, stopWorkPatch, type PauseLength, type PauseReason, type PauseSince, type WorkPause } from "@/coach/workPause";
import type { Option } from "@/onboarding/options";
import { animateNextLayout } from "@/lib/motion";
import { hapticSelection, hapticSuccess } from "@/lib/haptics";
import { formatDate } from "@/lib/dateFormat";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/**
 * « Mon cheval s'arrête » (onglet Coach, 1.4.0) : Gin pose ses questions
 * une à une (pourquoi, depuis quand, combien de temps, le vétérinaire),
 * puis montre son plan ; « C'est noté » range l'arrêt sur le cheval
 * (coach/workPause.ts). Jamais de diagnostic : blessé ou malade, le seul
 * conseil est d'appeler le vétérinaire.
 */
export default function WorkPauseScreen() {
  const colors = useThemeColors();
  const { horse: horseId } = useLocalSearchParams<{ horse?: string }>();
  const { horses, selectedHorse, updateHorse } = useHorses();
  const horse = horses.find((h) => h.id === horseId) ?? selectedHorse ?? null;
  const name = horse?.name ?? t("ton cheval");
  const [now] = useState(() => new Date());
  const [reason, setReason] = useState<PauseReason | null>(null);
  const [since, setSince] = useState<PauseSince | null>(null);
  const [length, setLength] = useState<PauseLength | null>(null);
  const [vet, setVet] = useState<"yes" | "no" | null>(null);

  const REASONS: Option<PauseReason>[] = [
    { value: "injury", label: t("Blessure ou boiterie"), icon: { name: "bandage", color: colors.accent } },
    { value: "illness", label: t("Il est malade"), icon: { name: "thermometer", color: colors.accent } },
    { value: "rest", label: t("Repos, vacances ou hiver au pré"), icon: { name: "weather-night", color: colors.primary } },
    { value: "retired", label: t("Il part à la retraite"), icon: { name: "flower-tulip-outline", color: colors.success } },
  ];
  const SINCE: Option<PauseSince>[] = [
    { value: "today", label: t("Aujourd'hui") },
    { value: "week", label: t("Quelques jours") },
    { value: "month", label: t("2 semaines environ") },
    { value: "longer", label: t("Plus longtemps") },
  ];
  const LENGTHS: Option<PauseLength>[] = [
    { value: "days", label: t("Quelques jours") },
    { value: "weeks", label: t("Quelques semaines") },
    { value: "months", label: t("Plusieurs mois") },
    { value: "unknown", label: needsVet(reason ?? "rest") ? t("Je ne sais pas, le vétérinaire dira") : t("Je ne sais pas encore") },
  ];
  const VET: Option<"yes" | "no">[] = [
    { value: "yes", label: t("Oui, il l'a vu") },
    { value: "no", label: t("Pas encore") },
  ];

  const askLength = reason !== null && reason !== "retired" && since !== null;
  const askVet = askLength && length !== null && needsVet(reason);
  const pause: WorkPause | null = useMemo(() => {
    if (!reason || !since) return null;
    if (reason === "retired") return { reason, since: sinceDate(since, now), length: "unknown", vetSeen: null };
    if (!length) return null;
    if (needsVet(reason) && !vet) return null;
    return { reason, since: sinceDate(since, now), length, vetSeen: needsVet(reason) ? vet === "yes" : null };
  }, [reason, since, length, vet, now]);
  const plan = pause ? pausePlan(pause, name, now) : null;

  function pick<T>(set: (v: T) => void) {
    return (v: T) => {
      hapticSelection();
      animateNextLayout();
      set(v);
    };
  }

  function save() {
    if (!horse || !pause || !plan) return;
    updateHorse(horse.id, { ...horse, ...stopWorkPatch(horse, pause, generateInjuryId) });
    saveWorkPause(horse.id, { reason: pause.reason, since: pause.since.toISOString(), length: pause.length, vetSeen: pause.vetSeen, repriseUntil: null });
    track("work_pause_saved", { reason: pause.reason, length: pause.length, vet: pause.vetSeen ?? "n/a" });
    hapticSuccess();
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/coaching");
  }

  const answered = (label: string, value: string, onChange: () => void) => (
    <TouchableOpacity
      key={label}
      accessibilityRole="button"
      accessibilityLabel={t("{label} : {value}. Modifier", { label, value })}
      onPress={() => {
        hapticSelection();
        animateNextLayout();
        onChange();
      }}
      className="flex-row items-center gap-3 rounded-full border border-border bg-surface px-4 py-3"
    >
      <MaterialCommunityIcons name="check-circle" size={20} color={colors.success} />
      <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{label}</Text>
      <Text className="flex-1 text-subhead text-text" numberOfLines={1}>
        {value}
      </Text>
      <Text className="text-footnote font-semibold text-link">{t("Modifier")}</Text>
    </TouchableOpacity>
  );

  const question = (title: string, children: React.ReactNode, delay = 0) => (
    <FadeInView delay={delay}>
      <View className="gap-3">
        <Text className="text-body font-semibold text-text" accessibilityRole="header">
          {title}
        </Text>
        {children}
      </View>
    </FadeInView>
  );

  return (
    <Screen edges={["top", "bottom"]} header={<ModalHeader title={t("{name} s'arrête", { name })} titleAccent={name} />}>
      <View className="flex-row items-center gap-3">
        <CoachMascot size={56} talkKey={`${reason}-${since}-${length}-${vet}`} />
        <Text className="flex-1 text-subhead leading-5 text-text">
          {plan
            ? t("Voici mon plan pour {name}. Tu pourras le changer quand tu veux.", { name })
            : t("Dis-moi ce qui se passe : je prépare la suite pour {name}.", { name })}
        </Text>
      </View>

      {/* Une question à la fois : celles déjà répondues tiennent sur une ligne,
          qu'on touche pour changer la réponse (et celles d'après). */}
      {reason
        ? answered(t("Pourquoi"), REASONS.find((o) => o.value === reason)!.label, () => {
            setReason(null);
            setSince(null);
            setLength(null);
            setVet(null);
          })
        : question(t("Pourquoi {name} s'arrête ?", { name }), <SingleSelect options={REASONS} value={reason} onChange={pick(setReason)} />)}
      {reason && since
        ? answered(t("Depuis"), SINCE.find((o) => o.value === since)!.label, () => {
            setSince(null);
            setLength(null);
            setVet(null);
          })
        : reason
          ? question(t("Depuis quand ?"), <SingleSelect options={SINCE} value={since} onChange={pick(setSince)} />, 40)
          : null}
      {askLength && length
        ? answered(t("Durée"), LENGTHS.find((o) => o.value === length)!.label, () => {
            setLength(null);
            setVet(null);
          })
        : askLength
          ? question(t("Pour combien de temps, à peu près ?"), <SingleSelect options={LENGTHS} value={length} onChange={pick(setLength)} />, 40)
          : null}
      {askVet && vet
        ? answered(t("Vétérinaire"), VET.find((o) => o.value === vet)!.label, () => setVet(null))
        : askVet
          ? question(t("Le vétérinaire l'a vu ?"), <SingleSelect options={VET} value={vet} onChange={pick(setVet)} />, 40)
          : null}

      {plan ? (
        <FadeInView delay={60}>
          <View className="gap-4 rounded-card border border-border bg-surface p-5 shadow-card">
            <Text className="text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
              {t("Le plan de Gin")}
            </Text>
            {plan.resumeOn ? (
              <Text className="text-body font-display text-text">{t("Reprise prévue vers le {date}", { date: formatDate(plan.resumeOn) })}</Text>
            ) : null}
            {plan.steps.map((step, i) => (
              <View key={i} className="flex-row items-start gap-3">
                <MaterialCommunityIcons name={plan.callVet && i === 0 ? "phone" : "check-circle-outline"} size={20} color={plan.callVet && i === 0 ? colors.danger : colors.success} />
                <Text className="flex-1 text-subhead leading-5 text-text">{step}</Text>
              </View>
            ))}
            {plan.callVet ? <EmptyStateButton label={t("Appeler mon vétérinaire")} onPress={() => router.push("/emergency")} /> : null}
          </View>
        </FadeInView>
      ) : null}

      {plan ? <PrimaryButton label={t("C'est noté")} onPress={save} disabled={!horse} testID="work-pause-save" /> : null}
    </Screen>
  );
}
