import { useMemo, useState } from "react";
import { ActivityIndicator , TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Text, TextInput } from "@/components/AppText";
import { useToast } from "@/components/Toast";
import { CoachConsentCard } from "@/coach/components/CoachConsentCard";
import { requestProgramBrief } from "@/coach/coachApi";
import { SKILL_LABEL, isSkill } from "@/coach/exerciseSkills";
import { PROGRAM_FOCUSES , GOAL_PROGRAM_WEEKS, possibleFocuses } from "@/coach/program";
import { focusForWorkOn } from "@/today/workOn";
import { useSubscription } from "@/subscription/store";
import { useRiderProfile } from "@/rider/store";
import { hapticError, hapticSuccess , hapticTap } from "@/lib/haptics";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { ModalHeader } from "@/components/ModalHeader";
import { CoachMascot } from "@/components/CoachMascot";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useAgenda } from "@/agenda/store";
import { useCoachContext } from "@/coach/useCoachContext";
import { FOCUS_LABEL } from "@/coach/programFocus";
import { isoDate } from "@/coach/facts";
import { track } from "@/lib/analytics";
import { useNextBlock } from "@/coach/useNextBlock";
import { useRecommendedProgram } from "@/coach/useRecommendedProgram";
import { IconChip } from "@/components/IconChip";
import { useHorsePremium } from "@/subscription/useHorsePremium";
import { openPaywall } from "@/subscription/paywall";
import { LANG, LOCALE, t } from "@/i18n";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * « Choisir un programme » (1.4.0) : tous les programmes de plusieurs
 * semaines au même endroit, pour ne plus monter à l'aveugle. Un programme est
 * un plan vers un but ; la semaine, elle, ne dit que les séances de cette
 * semaine. Chaque choix ouvre /program (coach/program.ts), calculé sur
 * l'appareil, sans IA.
 */
export default function ProgramsScreen() {
  const params = useLocalSearchParams<{ horse?: string }>();
  const { horses, selectedHorse } = useHorses();
  const { appointments } = useAgenda();
  const horse = horses.find((h) => h.id === params.horse) ?? selectedHorse ?? null;
  const [now] = useState(() => new Date());
  const next = useNextBlock(horse, now);
  const premium = useHorsePremium(horse);
  const ctx = useCoachContext(horse);
  // Seulement les axes que son terrain, sa discipline et les niveaux permettent.
  const focuses = useMemo(() => (ctx ? possibleFocuses(ctx) : []), [ctx]);
  // « Ce qui a coincé ? » (today/workOn.ts) : le programme qui le travaille, en premier.
  const workOn = ctx?.workOn ?? null;
  const workOnFocus = focusForWorkOn(workOn, focuses);
  const nextCompetition = useMemo(() => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return horse
      ? (appointments.filter((a) => a.type === "concours" && a.horseId === horse.id && a.date >= today).sort((a, b) => a.date.getTime() - b.date.getTime())[0] ?? null)
      : null;
  }, [appointments, horse, now]);

  // « Dis à Gin ce que tu veux travailler » (Premium du cavalier lui-même :
  // c'est un appel à l'IA, vérifié par le serveur).
  const { isActiveOrTrialing } = useSubscription();
  const { riderProfile } = useRiderProfile();
  const toast = useToast();
  const colors = useThemeColors();
  const [goalText, setGoalText] = useState("");
  const [asking, setAsking] = useState(false);
  const [needConsent, setNeedConsent] = useState(false);
  const [medical, setMedical] = useState<string | null>(null);

  async function askBrief() {
    if (!horse) return;
    if (!isActiveOrTrialing) {
      hapticTap();
      openPaywall("coach", { feature: "coach_program_brief", horseId: horse.id });
      return;
    }
    const text = goalText.trim();
    if (text.length < 3 || asking) return;
    setAsking(true);
    setMedical(null);
    const r = await requestProgramBrief({
      lang: LANG,
      goal: text,
      possibleFocuses: focuses,
      horse: { discipline: horse.discipline ?? null, level: horse.level ?? null, ageYears: horse.birthYear ? now.getFullYear() - horse.birthYear : null },
      riderLevel: riderProfile.level ?? null,
    });
    setAsking(false);
    track("coach_program_brief", { status: r.status });
    if (r.status === "ok") {
      const focus = PROGRAM_FOCUSES.find((f) => f === r.focus);
      if (!focus) return toast.show(t("Gin n'a pas pu préparer ce programme. Choisis-en un ci-dessous."));
      hapticSuccess();
      router.push({
        pathname: "/program",
        params: { kind: "focus", focus, horse: horse.id, why: r.summary, ...(isSkill(r.skill) ? { skill: r.skill } : {}) },
      });
      return;
    }
    hapticError();
    if (r.status === "medical") return setMedical(r.message);
    if (r.status === "consent") return setNeedConsent(true);
    if (r.status === "premium") return openPaywall("coach", { feature: "coach_program_brief", horseId: horse.id });
    toast.show(
      r.status === "quota"
        ? t("Tu as demandé 10 programmes sur mesure ce mois-ci. Choisis-en un ci-dessous.")
        : r.status === "network"
          ? t("Pas de connexion : choisis un programme ci-dessous.")
          : t("Gin n'a pas pu préparer ce programme. Choisis-en un ci-dessous.")
    );
  }

  function go(choice: string, pathname: "/program" | "/(tabs)/planning", extra: Record<string, string>) {
    hapticTap();
    track("coach_program_chosen", { choice });
    router.push({ pathname, params: { ...extra, ...(pathname === "/program" && horse ? { horse: horse.id } : {}) } } as never);
  }

  // LE programme conseillé, le même que l'onglet Coach et l'Accueil
  // (Premium : le prochain programme personnalisé ; sinon son objectif).
  const reco = useRecommendedProgram(horse, now);
  const recommended = reco?.program ?? null;
  const isRecommended = (kind: "fitness" | "focus" | "competition", f?: string) =>
    !!recommended && recommended.kind === kind && (kind !== "focus" || (recommended.kind === "focus" && recommended.focus === f));

  const fitnessChoice = (featured: boolean) => (
    <Choice
      key="fitness"
      featured={featured}
      icon="heart-pulse"
      title={t("Remise en forme")}
      detail={(featured && reco?.reason) || t("{n} semaines qui montent doucement en durée et en variété, sans échéance.", { n: GOAL_PROGRAM_WEEKS })}
      onPress={() => go(featured && reco?.personal ? "next_fitness" : "fitness", "/program", { kind: "fitness" })}
    />
  );
  const focusChoice = (f: (typeof focuses)[number], featured: boolean) => (
    <Choice
      key={f}
      featured={featured}
      icon={f === "flat" ? "horse-variant" : f === "obstacles" ? "fence" : f === "groundwork" ? "shoe-print" : "tree-outline"}
      title={t("Progresser : {focus}", { focus: FOCUS_LABEL(f) })}
      detail={(featured && reco?.reason) || t("{n} semaines centrées sur {focus}, la dernière plus légère pour souffler.", { n: GOAL_PROGRAM_WEEKS, focus: FOCUS_LABEL(f) })}
      onPress={() => go(featured && reco?.personal ? "next_focus" : `focus_${f}`, "/program", { kind: "focus", focus: f })}
    />
  );
  const competitionChoice = (featured: boolean) => (
    <Choice
      key="competition"
      featured={featured}
      icon="trophy-outline"
      title={nextCompetition ? t("Préparer le concours du {date}", { date: nextCompetition.date.toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) }) : t("Préparer un concours")}
      detail={nextCompetition ? t("Toutes les séances jusqu'au jour J, et la check-list.") : t("Note la date du concours : Gin prépare tout le planning jusqu'au jour J.")}
      onPress={() =>
        nextCompetition
          ? go("competition", "/program", { kind: "competition", date: isoDate(nextCompetition.date) })
          : go("add_competition", "/(tabs)/planning", { openForm: "concours", ts: String(Date.now()) })
      }
    />
  );
  const featured = !recommended
    ? null
    : recommended.kind === "fitness"
      ? fitnessChoice(true)
      : recommended.kind === "competition"
        ? competitionChoice(true)
        : focusChoice(recommended.focus, true);

  return (
    <Screen edges={["top", "bottom"]} header={<ModalHeader title={t("Choisir un programme")} onClose={() => router.back()} />}>
      <FadeInView>
        <View className="flex-row items-center gap-3">
          <CoachMascot size={56} />
          <Text className="flex-1 text-subhead leading-5 text-text">
            {t("Un programme, c'est plusieurs semaines vers un but : chaque séance est prête, tu la suis pas à pas.")}
          </Text>
        </View>
      </FadeInView>
      {!horse ? (
        <Text className="text-subhead text-muted">{t("Ajoute ton cheval : Gin prépare ses séances.")}</Text>
      ) : (
        <View className="gap-3">
          {/* Le questionnaire : quelques touchers, et Gin l'adapte (app/program-setup.tsx). */}
          <Choice
            icon="clipboard-check-outline"
            title={t("Créer son programme en quelques questions")}
            detail={t("Objectif, rythme, terrain : Gin l'adapte à {name}.", { name: horse.name })}
            onPress={() => {
              hapticTap();
              track("coach_program_chosen", { choice: "setup" });
              router.push({ pathname: "/program-setup", params: { horse: horse.id } });
            }}
          />
          {featured ? (
            <>
              <Text className="px-1 text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
                {t("Conseillé pour {name}", { name: horse.name })}
              </Text>
              {featured}
            </>
          ) : null}
          {next && premium ? null : next && next.number > 1 ? (
            // Verrou seulement après un premier programme : « prochain » n'a pas de
            // sens avant, et le premier choix d'un nouveau venu est gratuit.
            <Choice
              icon="lock-outline"
              title={t("Ton prochain programme personnalisé")}
              detail={t("Choisi d'après tes séances : l'axe le moins travaillé, jamais deux fois le même. Avec Premium.")}
              onPress={() => {
                hapticTap();
                track("coach_program_chosen", { choice: "next_locked" });
                openPaywall("coach", { feature: "coach_program_next", horseId: horse.id });
              }}
            />
          ) : null}
          {workOn && workOnFocus ? (
            <Choice
              icon="target"
              title={t("Travailler : {skill}", { skill: SKILL_LABEL[workOn]() })}
              detail={t("Ce qui a coincé à ta dernière séance guidée : {n} semaines pour le travailler, dans les règles de {name}.", { n: GOAL_PROGRAM_WEEKS, name: horse.name })}
              onPress={() => go("work_on", "/program", { kind: "focus", focus: workOnFocus, skill: workOn })}
            />
          ) : null}
          <Text className="px-1 pt-2 text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
            {featured ? t("Les autres programmes") : t("Tous les programmes")}
          </Text>
          {isRecommended("fitness") ? null : fitnessChoice(false)}
          {focuses.filter((f) => !isRecommended("focus", f)).map((f) => focusChoice(f, false))}
          {isRecommended("competition") ? null : competitionChoice(false)}

          {/* Sur mesure avec l'IA (Premium du cavalier lui-même) : en dernier, une ligne. */}
          <Text className="px-1 pt-2 text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
            {t("Sur mesure")}
          </Text>
          {needConsent ? (
            <CoachConsentCard onDecline={() => setNeedConsent(false)} />
          ) : !isActiveOrTrialing ? (
            <Choice
              icon="lock-outline"
              title={t("Dis à Gin ce que tu veux travailler")}
              detail={t("Avec tes mots : Gin en fait ton programme. Avec Premium.")}
              onPress={() => void askBrief()}
            />
          ) : (
            <View className="gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
              <View className="flex-row items-center gap-2">
                <MaterialCommunityIcons name="account-edit-outline" size={20} color={colors.primary} />
                <Text className="flex-1 text-subhead font-semibold text-text" accessibilityRole="header">
                  {t("Dis à Gin ce que tu veux travailler")}
                </Text>
              </View>
              <TextInput
                value={goalText}
                onChangeText={setGoalText}
                placeholder={t("Ex. : il se couche sur l'épaule gauche, on prépare un Club 2…")}
                multiline
                maxLength={300}
                editable={!asking}
                accessibilityLabel={t("Dis à Gin ce que tu veux travailler")}
                className="min-h-16 rounded-field bg-background px-4 py-3 text-body text-text"
              />
              {medical ? <Text className="text-footnote text-text">{medical}</Text> : null}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: asking || goalText.trim().length < 3 }}
                onPress={() => void askBrief()}
                className={`min-h-11 flex-row items-center justify-center gap-2 rounded-full px-5 ${goalText.trim().length < 3 ? "bg-highlight" : "bg-primary"}`}
              >
                {asking ? <ActivityIndicator color={colors.textOnPrimary} /> : null}
                <Text className={`text-subhead font-semibold ${goalText.trim().length < 3 ? "text-muted" : "text-on-primary"}`}>
                  {asking ? t("Gin prépare ton programme…") : t("Préparer mon programme")}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
      <Text className="text-footnote text-muted">{t("Un repère préparé par l'app : ton enseignant et ton vétérinaire ont le dernier mot.")}</Text>
    </Screen>
  );
}

function Choice({ icon, title, detail, onPress, featured = false }: { icon: IconName; title: string; detail: string; onPress: () => void; featured?: boolean }) {
  const colors = useThemeColors();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={featured ? t("{title}, conseillé. {detail}", { title, detail }) : `${title}. ${detail}`}
      onPress={onPress}
      activeOpacity={0.85}
      className="flex-row items-center gap-4 rounded-card border border-border bg-surface p-4 shadow-card"
      style={featured ? { borderColor: colors.primary, borderWidth: 2 } : undefined}
    >
      <IconChip name={icon} color={featured ? colors.primary : colors.accent} size={44} />
      <View className="flex-1 gap-1">
        <Text className="text-body font-semibold text-text">{title}</Text>
        <Text className="text-footnote text-muted" numberOfLines={3}>
          {detail}
        </Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
    </TouchableOpacity>
  );
}
