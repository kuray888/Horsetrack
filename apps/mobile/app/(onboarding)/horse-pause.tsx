import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { OnboardingShell } from "@/components/onboarding";
import { ChoiceChip } from "@/onboarding/components/ChoiceChip";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { statusOf } from "@/onboarding/horseStatus";
import { reactionOf, statusReaction } from "@/onboarding/reactions";
import { ONBOARDING_PAUSE_KEY, sinceDate, type PauseLength, type PauseSince } from "@/coach/workPause";
import { saveWorkPause } from "@/today/checkInStore";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

type Length = PauseLength | "retired";

/**
 * Son arrêt (onboarding avec le coach, 1.4.0) : à la place de « tes jours »
 * quand le cheval est blessé ou au repos. Depuis quand, combien de temps
 * et, blessé, si le vétérinaire l'a vu : Gin s'en sert pour son plan
 * (coach/workPause.ts). Gardé sous une clé provisoire, recopié sur le
 * cheval à la fin de l'onboarding. Facultatif.
 */
export default function HorsePauseStep() {
  const steps = useOnboardingSteps();
  const { editingHorse } = useOnboarding();
  const guard = useAdvanceGuard();
  const name = editingHorse.name.trim() || t("ton cheval");
  const status = statusOf(editingHorse);
  const injured = status === "injured";
  const [since, setSince] = useState<PauseSince | null>(null);
  const [length, setLength] = useState<Length | null>(null);
  const [vet, setVet] = useState<boolean | null>(null);

  const SINCE: [PauseSince, string][] = [
    ["today", t("Aujourd'hui")],
    ["week", t("Quelques jours")],
    ["month", t("2 semaines environ")],
    ["longer", t("Plus longtemps")],
  ];
  const LENGTHS: [Length, string][] = [
    ["days", t("Quelques jours")],
    ["weeks", t("Quelques semaines")],
    ["months", t("Plusieurs mois")],
    injured ? ["unknown", t("Le vétérinaire dira")] : ["retired", t("Il est à la retraite")],
  ];

  function next(skip: boolean) {
    if (!guard.tryAdvance()) return;
    if (!skip && since && length) {
      saveWorkPause(ONBOARDING_PAUSE_KEY, {
        reason: injured ? "injury" : length === "retired" ? "retired" : "rest",
        since: sinceDate(since, new Date()).toISOString(),
        length: length === "retired" ? "unknown" : length,
        vetSeen: injured ? vet : null,
        repriseUntil: null,
      });
    }
    track("onboarding_horse_pause", { skipped: skip, length: length ?? "", vet: vet ?? "" });
    router.push(steps.withRhythm ? "/(onboarding)/horse-rhythm" : "/(onboarding)/needs");
  }

  const group = (title: string, children: React.ReactNode) => (
    <View className="gap-3">
      <Text className="text-subhead font-semibold text-text">{title}</Text>
      <View className="flex-row flex-wrap gap-2">{children}</View>
    </View>
  );

  return (
    <OnboardingShell
      stepId="horse_pause"
      reaction={reactionOf(statusReaction(status, name))}
      step={steps.pause ?? 4}
      total={steps.total}
      overline={t("Son arrêt")}
      title={t("Depuis quand {name} s'arrête ?", { name })}
      titleAccent={name}
      subtitle={t("Gin prépare la suite : ses soins pendant l'arrêt, puis une reprise en douceur.")}
      ctaDisabled={!since || !length || (injured && vet === null)}
      onNext={() => next(false)}
      secondaryLabel={t("Je ne sais pas encore")}
      onSecondary={() => next(true)}
    >
      <View className="gap-6">
        {group(t("Depuis"), SINCE.map(([v, label]) => <ChoiceChip key={v} label={label} role="radio" on={since === v} onPress={() => setSince(v)} />))}
        {group(t("Pour combien de temps, à peu près ?"), LENGTHS.map(([v, label]) => <ChoiceChip key={v} label={label} role="radio" on={length === v} onPress={() => setLength(v)} />))}
        {injured
          ? group(t("Le vétérinaire l'a vu ?"), [
              <ChoiceChip key="y" label={t("Oui, il l'a vu")} role="radio" on={vet === true} onPress={() => setVet(true)} />,
              <ChoiceChip key="n" label={t("Pas encore")} role="radio" on={vet === false} onPress={() => setVet(false)} />,
            ])
          : null}
      </View>
    </OnboardingShell>
  );
}
