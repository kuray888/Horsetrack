import { useEffect, useMemo, useRef, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Text } from "@/components/AppText";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { ModalHeader } from "@/components/ModalHeader";
import { CoachMascot } from "@/components/CoachMascot";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { OptionCard, PrimaryButton } from "@/components/onboarding";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useAgenda } from "@/agenda/store";
import { useRiderProfile } from "@/rider/store";
import { useCoachContext } from "@/coach/useCoachContext";
import { possibleFocuses, GOAL_PROGRAM_WEEKS, GOAL_WEEK_CHOICES } from "@/coach/program";
import { goalChoices, GOAL_LABEL, type ProgramGoal } from "@/coach/programGoal";
import { setProgramGoal, useProgramGoal } from "@/coach/programGoalStore";
import { setupDestination, setupSteps, type HorseState, type SetupStep } from "@/coach/programSetup";
import { RIDER_LEVEL_CHOICES, RIDER_LEVEL_SHORT } from "@/coach/tailored";
import { setCoachAvailability, useCoachAvailabilityState } from "@/coach/availabilityStore";
import { ARENA_SIZES, availabilityFor, DEFAULT_GROUNDS, KITS, kitOn, MINUTES_CHOICES, PLACES, chosenPlaces, withKit, withPlaces, type Grounds } from "@/coach/availability";
import { ARENA_SIZE_LABEL, KIT_LABEL, PLACE_LABEL } from "@/coach/groundsLabels";
import { setWeeklyTarget, useWeekNeedsState } from "@/today/weekNeedsStore";
import { targetFor } from "@/today/weekNeedsState";
import { defaultWeeklyTarget } from "@/today/weekNeeds";
import { useHorsePremium } from "@/subscription/useHorsePremium";
import { isoDate } from "@/coach/facts";
import { hapticSelection, hapticSuccess } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import type { RiderLevel } from "@/onboarding/store";



/**
 * « Créer mon programme » (audit du 2026-12-13) : une question par écran,
 * réponses à toucher, ce qu'on sait déjà présélectionné (coach/programSetup.ts),
 * puis ce que Gin a pris en compte, et la fiche du programme. Rien n'est
 * commencé ici : on choisit, la fiche montre le résultat avant tout paywall.
 */
export default function ProgramSetupScreen() {
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ horse?: string }>();
  const { horses, selectedHorse } = useHorses();
  const horse = horses.find((h) => h.id === params.horse) ?? selectedHorse ?? null;
  const ctx = useCoachContext(horse);
  const premium = useHorsePremium(horse);
  const { appointments } = useAgenda();
  const { riderProfile, setRiderProfile } = useRiderProfile();
  const savedGoal = useProgramGoal(horse?.id ?? null);
  const { availability: allAvailability } = useCoachAvailabilityState();
  const weekNeeds = useWeekNeedsState();
  const possible = useMemo(() => (ctx ? possibleFocuses(ctx) : []), [ctx]);
  const [steps] = useState(() => setupSteps({ hasRiderLevel: !!riderProfile.level, premium }));
  const [index, setIndex] = useState(0);
  const step: SetupStep | "reveal" = index < steps.length ? steps[index] : "reveal";

  const current = horse ? availabilityFor(allAvailability, horse.id) : null;
  const [goal, setGoal] = useState<ProgramGoal>(savedGoal ?? "guide");
  const [level, setLevel] = useState<RiderLevel | null>(riderProfile.level ?? null);
  const [state, setState] = useState<HorseState>(horse?.fitnessLevel === "REOPENING" ? "reprise" : "fit");
  const [perWeek, setPerWeek] = useState(() => (horse ? targetFor(weekNeeds, horse.id, defaultWeeklyTarget(horse.workload)) : 3));
  const [minutes, setMinutes] = useState<number>(current?.minutes ?? 45);
  const [grounds, setGrounds] = useState<Grounds>(current?.grounds ?? DEFAULT_GROUNDS);
  const [weeks, setWeeks] = useState<number>(GOAL_PROGRAM_WEEKS);

  useEffect(() => {
    track("program_setup_step", { step, index });
  }, [step, index]);

  // La révélation finit d'elle-même ; fermer l'écran l'annule.
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (revealTimer.current) clearTimeout(revealTimer.current);
  }, []);

  if (!horse) {
    return (
      <Screen edges={["top", "bottom"]} header={<ModalHeader title={t("Créer son programme")} onClose={() => router.back()} />}>
        <Text className="text-subhead text-muted">{t("Ajoute ton cheval : Gin prépare ses séances.")}</Text>
      </Screen>
    );
  }
  const h = horse;

  function next() {
    hapticSelection();
    // Dernière réponse : ce que Gin a pris en compte, montré un instant (rien
    // n'est inventé), puis la fiche du programme.
    if (index + 1 >= steps.length) revealTimer.current = setTimeout(() => finish(), prefersReducedMotion() ? 600 : 1600);
    setIndex((i) => i + 1);
  }

  /** Enregistre ce qui a été choisi (sur l'appareil, comme dans « Planifier ma semaine »), puis la fiche. */
  function finish() {
    setProgramGoal(h.id, goal);
    if (level && level !== riderProfile.level) setRiderProfile({ ...riderProfile, level });
    setWeeklyTarget(h.id, perWeek);
    if (current) setCoachAvailability(h.id, { ...current, minutes, grounds });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const comp = appointments.filter((a) => a.type === "concours" && a.horseId === h.id && a.date >= today).sort((a, b) => a.date.getTime() - b.date.getTime())[0];
    const dest = setupDestination({ goal, horse: state, weeks: premium ? weeks : null, discipline: h.discipline ?? null, possible, nextCompetition: comp ? isoDate(comp.date) : null });
    hapticSuccess();
    track("program_setup_done", { goal, horse: state, per_week: perWeek, minutes, to: dest.to, places: chosenPlaces(grounds).join(","), arena_size: grounds.arenaSize ?? null });
    if (dest.to === "work_pause") return router.replace({ pathname: "/work-pause", params: { horse: h.id } });
    if (dest.to === "add_competition") return router.replace({ pathname: "/(tabs)/planning", params: { openForm: "concours", ts: String(Date.now()) } });
    if (dest.to === "competition") return router.replace({ pathname: "/program", params: { kind: "competition", date: dest.date, horse: h.id } });
    router.replace({ pathname: "/program", params: { ...dest.params, horse: h.id, weeks: String(dest.weeks) } });
  }

  const total = steps.length;
  const title =
    step === "goal"
      ? t("Qu'est-ce que tu cherches avec {name} ?", { name: h.name })
      : step === "level"
        ? t("Ton niveau ?")
        : step === "horse"
          ? t("Comment va {name} en ce moment ?", { name: h.name })
          : step === "rhythm"
            ? t("Ton rythme avec {name} ?", { name: h.name })
            : step === "grounds"
              ? t("Où montes-tu {name}, et avec quoi ?", { name: h.name })
              : step === "length"
                ? t("Sur combien de semaines ?")
                : t("Gin prépare le programme de {name}", { name: h.name });

  return (
    <Screen
      edges={["top", "bottom"]}
      header={
        <ModalHeader title={t("Créer son programme")} onClose={() => router.back()} />
      }
      footer={
        step === "rhythm" || step === "grounds" ? <PrimaryButton label={t("Continuer")} onPress={next} testID="program-setup-next" /> : undefined
      }
    >
      {index > 0 && step !== "reveal" ? (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => {
            hapticSelection();
            setIndex(index - 1);
          }}
          className="min-h-11 flex-row items-center gap-1 self-start"
        >
          <MaterialCommunityIcons name="chevron-left" size={20} color={colors.primary} />
          <Text className="text-subhead font-semibold text-link">{t("Précédent")}</Text>
        </TouchableOpacity>
      ) : null}
      {step !== "reveal" ? (
        <View className="flex-row gap-1" accessible accessibilityLabel={t("Question {n} sur {total}", { n: index + 1, total })}>
          {steps.map((s, i) => (
            <View key={s} className="h-1 flex-1 rounded-full" style={{ backgroundColor: i <= index ? colors.primary : colors.border }} />
          ))}
        </View>
      ) : null}
      <FadeInView key={step}>
        <View className="gap-4">
          <View className="flex-row items-center gap-3">
            <CoachMascot size={56} talkKey={step} />
            <Text className="flex-1 font-display text-title2 text-text" accessibilityRole="header">
              {title}
            </Text>
          </View>

          {step === "goal"
            ? goalChoices(possible).map((g) => (
                <OptionCard key={g} label={GOAL_LABEL[g]()} selected={goal === g} onPress={() => (setGoal(g), next())} />
              ))
            : null}

          {step === "level"
            ? RIDER_LEVEL_CHOICES.map((lv) => <OptionCard key={lv} label={RIDER_LEVEL_SHORT[lv]()} selected={level === lv} onPress={() => (setLevel(lv), next())} />)
            : null}

          {step === "horse" ? (
            <>
              <OptionCard label={t("En forme")} selected={state === "fit"} onPress={() => (setState("fit"), next())} />
              <OptionCard label={t("Il reprend après une pause")} selected={state === "reprise"} onPress={() => (setState("reprise"), next())} />
              <OptionCard label={t("Blessé, malade ou au repos")} selected={state === "stop"} onPress={() => (setState("stop"), next())} />
            </>
          ) : null}

          {step === "rhythm" ? (
            <View className="gap-4">
              <Text className="text-subhead font-semibold text-text">{t("Séances par semaine")}</Text>
              <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <Chip key={n} label={String(n)} on={perWeek === n} onPress={() => setPerWeek(n)} />
                ))}
              </View>
              <Text className="text-subhead font-semibold text-text">{t("Temps par séance")}</Text>
              <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                {MINUTES_CHOICES.map((m) => (
                  <Chip key={m} label={t("{n} min", { n: m })} on={minutes === m} onPress={() => setMinutes(m)} />
                ))}
              </View>
            </View>
          ) : null}

          {step === "grounds" ? (
            <View className="gap-3">
              {PLACES.map((p) => {
                const on = chosenPlaces(grounds).includes(p);
                return (
                  <OptionCard
                    key={p}
                    multiple
                    label={PLACE_LABEL[p]()}
                    selected={on}
                    onPress={() => (hapticSelection(), setGrounds(withPlaces(grounds, on ? chosenPlaces(grounds).filter((x) => x !== p) : [...chosenPlaces(grounds), p])))}
                  />
                );
              })}
              {chosenPlaces(grounds).some((p) => p === "arena" || p === "indoor") ? (
                <View className="gap-2">
                  <Text className="text-subhead font-semibold text-text">{t("Sa taille")}</Text>
                  <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                    {ARENA_SIZES.map((z) => (
                      <Chip key={z} label={ARENA_SIZE_LABEL[z]()} on={grounds.arenaSize === z} onPress={() => setGrounds({ ...grounds, arenaSize: grounds.arenaSize === z ? null : z })} />
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {step === "grounds" ? (
            <View className="gap-2">
              <Text className="text-subhead font-semibold text-text">{t("Ton matériel")}</Text>
              <View className="flex-row flex-wrap gap-2">
                {KITS.map((k) => (
                  <Chip key={k} role="checkbox" label={KIT_LABEL[k]()} on={kitOn(grounds, k)} onPress={() => setGrounds(withKit(grounds, k, !kitOn(grounds, k)))} />
                ))}
              </View>
            </View>
          ) : null}

          {step === "length"
            ? GOAL_WEEK_CHOICES.map((n) => <OptionCard key={n} label={t("{n} semaines", { n })} selected={weeks === n} onPress={() => (setWeeks(n), next())} />)
            : null}

          {step === "reveal" ? (
            <View className="gap-3" accessibilityLiveRegion="polite">
              {[
                h.birthYear ? t("{name}, {n} ans", { name: h.name, n: new Date().getFullYear() - h.birthYear }) : h.name,
                GOAL_LABEL[goal](),
                perWeek === 1 ? t("1 séance par semaine") : t("{n} séances par semaine", { n: perWeek }),
                t("{n} min au plus", { n: minutes }),
                state === "reprise" ? t("Une reprise en douceur") : null,
              ]
                .filter((x): x is string => !!x)
                .map((line, i) => (
                  <FadeInView key={line} delay={Math.min(120 * i, 480)}>
                    <View className="flex-row items-center gap-2">
                      <MaterialCommunityIcons name="check-circle" size={20} color={colors.success} />
                      <Text className="flex-1 text-body text-text">{line}</Text>
                    </View>
                  </FadeInView>
                ))}
            </View>
          ) : null}
        </View>
      </FadeInView>
    </Screen>
  );
}

function Chip({ label, on, onPress, role = "radio" }: { label: string; on: boolean; onPress: () => void; role?: "radio" | "checkbox" }) {
  return (
    <TouchableOpacity
      accessibilityRole={role}
      accessibilityState={{ checked: on }}
      onPress={() => {
        hapticSelection();
        onPress();
      }}
      className={`min-h-11 min-w-11 items-center justify-center rounded-full px-4 ${on ? "bg-primary" : "bg-highlight"}`}
    >
      <Text className={`text-subhead font-semibold ${on ? "text-on-primary" : "text-text"}`}>{label}</Text>
    </TouchableOpacity>
  );
}
