import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Share, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useActiveSessionSpace } from "@/components/ActiveSessionBar";
import { Text } from "@/components/AppText";
import { IconChip } from "@/components/IconChip";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import { useHorses, type Horse } from "@/horses/store";
import { Image } from "@/components/AppImage";
import { HorseMonogram } from "@/horses/components/HorseMonogram";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { activeBlock } from "@/coach/programHistory";
import { blockProgress, programSessionStats } from "@/coach/programBlock";
import { trackProgramSession } from "@/coach/programMetrics";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { defaultWeeklyTarget, WEEK_NEEDS, weekNeeds, type WeekNeed } from "@/today/weekNeeds";
import { targetFor } from "@/today/weekNeedsState";
import { useWeekNeedsState } from "@/today/weekNeedsStore";
import { clearPendingReward, usePendingReward, type PendingBadge, type PendingReward, type PendingSave } from "@/today/saveRewardStore";
import { router } from "expo-router";
import { saveRewardContent, type RewardFacts, type SaveKind, type SaveRewardContent } from "@/today/saveReward";
import { hapticSuccess } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import { PrimaryButton } from "@/components/onboarding";
import { FlotIcon } from "@/progress/components/FlotTrack";
import { seasonOf } from "@/progress/seasonRosette";
import { seasonTitle } from "@/progress/rosetteText";
import { referralCodeForShare } from "@/lib/referral";
import { appendReferral } from "@/rides/shareCardLogic";
import { DOWNLOAD_URL } from "@/lib/links";
import { FeelChips } from "@/today/components/FeelChips";
import { useSessionFeels } from "@/today/checkInStore";
import { askFeelAfterSave, feelsOf } from "@/today/sessionFeel";

/** Le temps de laisser le formulaire se fermer et les listes se mettre à jour. */
const SETTLE_MS = 450;
const SHOW_MS = 3800;
/** Temps en plus quand la carte pose « Comment c'était ? ». */
const FEEL_EXTRA_MS = 4000;
/** Après une réponse : le temps de la question suivante. */
const ANSWER_MS = 8000;

const KIND_ICON: Record<SaveKind, keyof typeof MaterialCommunityIcons.glyphMap> = {
  session: "horse-variant",
  care: "medical-bag",
  memory: "camera-outline",
  expense: "cash",
};
const NEED_LABEL: Record<WeekNeed, () => string> = { bouger: () => t("Bouger"), soigner: () => t("Soigner"), moment: () => t("À deux") };

/**
 * Récompense juste après une saisie (cf. today/saveReward.ts) : une carte en
 * bas de l'écran, 4 secondes, avec ce que la saisie a changé et les 3
 * besoins de la semaine (celui qui vient d'être rempli s'anime). Vibration de
 * réussite ; confettis pour une semaine complète seulement, jamais avec
 * « Réduire les animations ». Monté une fois, à la racine.
 */
export function SaveRewardHost() {
  const pending = usePendingReward();
  const [ready, setReady] = useState<PendingReward | null>(null);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setReady(pending), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [pending]);
  if (!ready || pending?.id !== ready.id) return null;
  const done = () => clearPendingReward(ready.id);
  return ready.kind === "badge" ? <BadgeCard key={ready.id} badge={ready} onDone={done} /> : <RewardCard key={ready.id} reward={ready} onDone={done} />;
}

/** Nouveau badge : le cheval, fier, et l'objectif suivant (cf. MilestoneWatcher). */
function BadgeCard({ badge, onDone }: { badge: PendingBadge; onDone: () => void }) {
  const { horses } = useHorses();
  const horse = horses.find((h) => h.id === badge.horseId);
  if (badge.flot) return <FlotWonCard title={badge.title} next={badge.next} flot={badge.flot} horseName={horse?.name ?? null} onDone={onDone} />;
  return <BadgeCardView title={badge.title} next={badge.next} horseId={badge.horseId} horse={horse} onDone={onDone} />;
}

/**
 * Flot de la saison gagné (décision du 2026-12-08) : le grand moment, au
 * centre, avec le flot au métal du palier, des confettis (jamais avec
 * « Réduire les animations ») et « Partager ». Pas de fermeture automatique :
 * « Continuer » est là tout de suite. Au plus 3 par cheval et par saison.
 */
export function FlotWonCard({
  title,
  next,
  flot,
  horseName,
  onDone,
}: {
  title: string;
  next: string | null;
  flot: { tier: number; ribbons: number };
  horseName: string | null;
  onDone: () => void;
}) {
  const colors = useThemeColors();
  const cat = categoryColorsFor(useTheme().scheme);
  const reduced = prefersReducedMotion();
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [pop] = useState(() => new Animated.Value(reduced ? 1 : 0.3));
  useEffect(() => {
    hapticSuccess();
    if (!reduced) {
      Animated.timing(progress, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 110, delay: 160, useNativeDriver: true }).start();
    }
    // Une fois par flot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const season = seasonOf(new Date());
  const weeks = flot.ribbons === 1 ? t("1 semaine active cette saison") : t("{n} semaines actives cette saison", { n: flot.ribbons });

  async function share() {
    const code = await referralCodeForShare();
    track("flot_shared", { tier: flot.tier, with_code: !!code });
    const message = t("{title} : {weeks} sur Horsetrack{url}", { title, weeks, url: DOWNLOAD_URL ? ` — ${DOWNLOAD_URL}` : "" });
    Share.share({ message: appendReferral(message, code) }).catch(() => {});
  }

  return (
    <View className="absolute inset-0 items-center justify-center px-6">
      {/* Voile des feuilles : le moment passe devant l'écran, rien ne se
          touche derrière. */}
      <Animated.View style={{ opacity: progress }} className="absolute inset-0 bg-black/40" />
      {!reduced ? <Confetti colors={[cat.seance, cat.soin, cat.journal, colors.accent, colors.primary]} /> : null}
      <Animated.View
        style={{ opacity: progress, width: "100%", shadowColor: colors.primary, shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 8 }}
        className="items-center gap-3 rounded-card border border-border bg-surface p-6"
        accessibilityViewIsModal
        accessibilityLiveRegion="polite"
      >
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <FlotIcon tier={flot.tier} reached size={88} />
        </Animated.View>
        <Text className="text-caption font-bold uppercase tracking-wide text-muted">{seasonTitle(season.quarter, season.year)}</Text>
        <Text className="text-center font-display text-title2 text-text" accessibilityRole="header">
          {title}
        </Text>
        <Text className="text-center text-subhead text-muted">{weeks}</Text>
        {next ? <Text className="text-center text-footnote text-muted">{next}</Text> : null}
        <View className="mt-2 w-full gap-2">
          <PrimaryButton label={t("Continuer")} onPress={onDone} />
          <TouchableOpacity
            onPress={() => void share()}
            accessibilityRole="button"
            accessibilityLabel={horseName ? t("Partager le flot de {name}", { name: horseName }) : t("Partager")}
            className="min-h-[44px] flex-row items-center justify-center gap-2"
          >
            <MaterialCommunityIcons name="export-variant" size={20} color={colors.primary} />
            <Text className="text-subhead font-semibold text-link">{t("Partager")}</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

/** Carte du nouveau badge, sans store : aussi dans horsetrack://dev-preview. */
export function BadgeCardView({
  title,
  next,
  horseId,
  horse,
  onDone,
}: {
  title: string;
  next: string | null;
  horseId: string;
  horse?: Pick<Horse, "photoUrl" | "coat" | "name">;
  onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  // Au-dessus de la barre « séance en cours » quand elle est là.
  const barSpace = useActiveSessionSpace();
  const colors = useThemeColors();
  const reduced = prefersReducedMotion();
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [pop] = useState(() => new Animated.Value(reduced ? 1 : 0.4));
  useEffect(() => {
    hapticSuccess();
    if (!reduced) {
      Animated.timing(progress, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, delay: 180, useNativeDriver: true }).start();
    }
    const timer = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(timer);
    // Une fois par badge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });
  const heading = horse ? t("Nouveau badge avec {name}", { name: horse.name }) : t("Nouveau badge");
  return (
    <View pointerEvents="box-none" className="absolute inset-0">
      <View pointerEvents="box-none" className="absolute inset-x-0 px-4" style={{ bottom: insets.bottom + 64 + barSpace }}>
        <Animated.View style={{ opacity: progress, transform: [{ translateY }] }}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              onDone();
              router.push(`/horse/${horseId}`);
            }}
            className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-4"
            style={{ shadowColor: colors.primary, shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 6 }}
            accessibilityRole="button"
            accessibilityLabel={[heading, title, next].filter(Boolean).join(". ")}
            accessibilityHint={t("Ouvre la fiche du cheval")}
            accessibilityLiveRegion="polite"
          >
            <Animated.View style={{ transform: [{ scale: pop }] }}>
              {horse ? (
                <RewardHorse horse={horse} ring={colors.accent} />
              ) : (
                <IconChip name="medal-outline" color={colors.accent} size={40} />
              )}
            </Animated.View>
            <View className="flex-1">
              <Text className="text-caption font-bold uppercase tracking-wide text-muted">{heading}</Text>
              <Text className="text-subhead font-semibold text-text">{title}</Text>
              {next ? (
                <Text className="text-footnote text-muted" numberOfLines={2}>
                  {next}
                </Text>
              ) : null}
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} accessibilityElementsHidden />
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}

function RewardCard({ reward, onDone }: { reward: PendingSave; onDone: () => void }) {
  const { horses } = useHorses();
  const { sessions } = useSessions();
  const { appointments, journal } = useAgenda();
  const weekState = useWeekNeedsState();
  const programBlocks = useProgramBlocks();
  const sessionFeels = useSessionFeels();
  const horse = horses.find((h) => h.id === reward.horseId);
  // « Comment c'était ? » après « C'est fait » : décidé une fois, à l'affichage.
  const [askFeel] = useState(() =>
    askFeelAfterSave({ kind: reward.kind, feels: feelsOf(sessionFeels, reward.horseId), sessions, horseId: reward.horseId, now: new Date() })
  );

  // Calculé une fois, à l'affichage : la carte dit ce que CETTE saisie a changé.
  const [computed] = useState<{ content: SaveRewardContent; mood: RewardMood } | null>(() => {
    if (!horse) return null;
    const now = new Date();
    const week = weekNeeds({
      horseId: horse.id,
      sessions,
      appointments,
      journal,
      now,
      target: targetFor(weekState, horse.id, defaultWeeklyTarget(horse.workload)),
      latched: reward.latched,
    });
    // Une séance faite pendant un bloc : la récompense dit où en est le programme.
    const running = activeBlock(programBlocks, horse.id, now);
    const progress = running ? blockProgress(running, sessions.filter((s) => s.horseId === horse.id && !s.cancelledAt), now) : null;
    const horseSessions = sessions.filter((s) => s.horseId === horse.id && !s.cancelledAt);
    const stats = running ? programSessionStats(running, horseSessions, now) : null;
    const block = progress ? { done: progress.done, planned: progress.planned, week: stats?.week ?? progress.week, total: progress.totalWeeks, weekComplete: stats?.weekComplete ?? false } : null;
    return {
      content: saveRewardContent({ kind: reward.kind, horseName: horse.name, week, facts: monthFacts(horse.id, sessions, journal, now), block }),
      mood: week.mood,
    };
  });

  // Mesure du programme (audit du 2026-12-13) : 1re séance et délai, semaine
  // complète, une fois chacune (coach/programMetrics.ts).
  useEffect(() => {
    if (!horse || reward.kind !== "session") return;
    const now = new Date();
    const running = activeBlock(programBlocks, horse.id, now);
    if (!running) return;
    void trackProgramSession(programSessionStats(running, sessions.filter((s) => s.horseId === horse.id && !s.cancelledAt), now), running.id, running.kind);
    // Une fois, à l'affichage de la récompense.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <RewardCardView
      content={computed?.content ?? null}
      kind={reward.kind}
      onDone={onDone}
      horse={horse}
      mood={computed?.mood}
      feel={askFeel && horse ? { horseId: horse.id, horseName: horse.name } : undefined}
    />
  );
}

type RewardMood = "calme" | "content" | "rayonnant";

/** Carte seule, sans store : montrée aussi dans horsetrack://dev-preview.
 * Avec `horse`, c'est lui qui réagit (photo, ou dessin de sa robe dans
 * l'humeur de la semaine), avec un petit saut. */
export function RewardCardView({
  content,
  kind,
  onDone,
  horse,
  mood = "content",
  feel,
}: {
  content: SaveRewardContent | null;
  kind: SaveKind;
  onDone: () => void;
  horse?: Pick<Horse, "photoUrl" | "coat" | "name">;
  mood?: RewardMood;
  /** « Comment c'était ? » sous la carte (séance faite, cf. askFeelAfterSave). */
  feel?: { horseId: string; horseName: string };
}) {
  // Fermeture automatique, relancée à chaque réponse à « Comment c'était ? ».
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  // Au-dessus de la barre « séance en cours » quand elle est là.
  const barSpace = useActiveSessionSpace();
  const colors = useThemeColors();
  const cat = categoryColorsFor(useTheme().scheme);
  const reduced = prefersReducedMotion();
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [pop] = useState(() => new Animated.Value(reduced ? 1 : 0.4));

  useEffect(() => {
    if (!content) {
      onDone();
      return;
    }
    hapticSuccess();
    track("save_reward_shown", { kind: kind, need: content.justFilled ?? "none", complete: content.celebrate, fact: !!content.fact });
    if (!reduced) {
      Animated.timing(progress, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, delay: 180, useNativeDriver: true }).start();
    }
    // Avec la question, le temps de lire et de répondre.
    closeTimer.current = setTimeout(onDone, (content.celebrate ? SHOW_MS + 1200 : SHOW_MS) + (feel ? FEEL_EXTRA_MS : 0));
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
    // Une fois par récompense.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!content) return null;
  const needColor: Record<WeekNeed, string> = { bouger: cat.seance, soigner: cat.soin, moment: cat.journal };
  const kindColor: Record<SaveKind, string> = { session: cat.seance, care: cat.soin, memory: cat.journal, expense: cat.planning };
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });
  const label = [content.title, content.line, content.fact].filter(Boolean).join(". ");

  return (
    <View pointerEvents="box-none" className="absolute inset-0">
      {content.celebrate && !reduced ? <Confetti colors={[cat.seance, cat.soin, cat.journal, colors.accent, colors.primary]} /> : null}
      <View pointerEvents="box-none" className="absolute inset-x-0 px-4" style={{ bottom: insets.bottom + 64 + barSpace }}>
        <Animated.View style={{ opacity: progress, transform: [{ translateY }] }}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={onDone}
            className="gap-3 rounded-card border border-border bg-surface p-4"
            style={{ shadowColor: colors.primary, shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 6 }}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={t("Ferme ce message")}
            accessibilityLiveRegion="polite"
          >
            <View className="flex-row items-center gap-3">
              {horse ? (
                <Animated.View style={{ transform: [{ scale: pop }] }}>
                  <RewardHorse horse={horse} ring={kindColor[kind]} />
                </Animated.View>
              ) : (
                <IconChip name={KIND_ICON[kind]} color={kindColor[kind]} size={40} />
              )}
              <View className="flex-1">
                <Text className="text-subhead font-semibold text-text">{content.title}</Text>
                <Text className="text-footnote text-muted" numberOfLines={2}>
                  {content.line}
                </Text>
              </View>
            </View>
            <View className="flex-row gap-2" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {WEEK_NEEDS.map((n) => {
                const on = content.filled[n];
                const isNew = content.justFilled === n || (content.celebrate && on);
                const dot = (
                  <View
                    className={`flex-1 flex-row items-center justify-center gap-1 rounded-full px-2 py-1 ${on ? "" : "bg-highlight"}`}
                    style={on ? { backgroundColor: `${needColor[n]}26` } : undefined}
                  >
                    <MaterialCommunityIcons name={on ? "check-circle" : "circle-outline"} size={16} color={on ? needColor[n] : colors.textMuted} />
                    <Text className={`text-caption font-semibold ${on ? "text-text" : "text-muted"}`} numberOfLines={1}>
                      {NEED_LABEL[n]()}
                    </Text>
                  </View>
                );
                return isNew ? (
                  <Animated.View key={n} style={{ flex: 1, transform: [{ scale: pop }] }}>
                    {dot}
                  </Animated.View>
                ) : (
                  <View key={n} style={{ flex: 1 }}>
                    {dot}
                  </View>
                );
              })}
            </View>
            {content.fact ? (
              <View className="flex-row items-center gap-2">
                <MaterialCommunityIcons name="star-four-points" size={16} color={colors.accent} accessibilityElementsHidden />
                <Text className="flex-1 text-footnote text-text">{content.fact}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
          {feel ? (
            <View className="mt-2 rounded-card border border-border bg-surface p-4">
              <FeelChips
                horseId={feel.horseId}
                horseName={feel.horseName}
                source="done"
                // Chaque réponse laisse le temps de la suivante (et de toucher « Urgence »).
                onInteract={() => {
                  if (closeTimer.current) clearTimeout(closeTimer.current);
                  closeTimer.current = setTimeout(onDone, ANSWER_MS);
                }}
                onChosen={() => {
                  if (closeTimer.current) clearTimeout(closeTimer.current);
                  closeTimer.current = setTimeout(onDone, 1500);
                }}
              />
            </View>
          ) : null}
        </Animated.View>
      </View>
    </View>
  );
}

function monthFacts(
  horseId: string,
  sessions: { horseId: string | null; date: Date; completed: boolean; activityType: string; durationMinutes: number | null }[],
  journal: { horseId: string | null; date: Date }[],
  now: Date
): RewardFacts {
  const inMonth = (d: Date) => d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d <= now;
  const done = sessions.filter((s) => s.horseId === horseId && s.completed && s.activityType !== "repos" && inMonth(s.date));
  return {
    monthSessions: done.length,
    monthMinutes: done.reduce((n, s) => n + (s.durationMinutes ?? 0), 0),
    monthMemories: journal.filter((j) => j.horseId === horseId && inMonth(j.date)).length,
  };
}

/** Quelques confettis aux couleurs des catégories, 1,6 s, pilote natif. */
function Confetti({ colors }: { colors: string[] }) {
  const [pieces] = useState(() =>
    Array.from({ length: 28 }, (_, i) => ({
      x: (i * 37) % 100,
      drift: ((i * 53) % 60) - 30,
      delay: (i * 29) % 300,
      color: colors[i % colors.length],
      size: 6 + ((i * 7) % 5),
      v: new Animated.Value(0),
    }))
  );
  useEffect(() => {
    Animated.parallel(
      pieces.map((p) => Animated.timing(p.v, { toValue: 1, duration: 1600, delay: p.delay, easing: Easing.out(Easing.quad), useNativeDriver: true }))
    ).start();
  }, [pieces]);
  const height = useMemo(() => 520, []);
  return (
    <View pointerEvents="none" className="absolute inset-x-0 top-0" style={{ height }}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: `${p.x}%`,
            top: -12,
            width: p.size,
            height: p.size * 1.6,
            borderRadius: 2,
            backgroundColor: p.color,
            opacity: p.v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) },
              { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.drift * 12}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** Le cheval dans la récompense : photo, sinon son médaillon (initiale sur
 * la couleur de sa robe). */
function RewardHorse({ horse, ring }: { horse: Pick<Horse, "photoUrl" | "coat" | "name">; ring: string }) {
  const SIZE = 44;
  return (
    <View className="items-center justify-center rounded-full" style={{ width: SIZE + 6, height: SIZE + 6, borderWidth: 2, borderColor: ring }}>
      {horse.photoUrl ? (
        <Image source={{ uri: horse.photoUrl }} style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2 }} contentFit="cover" />
      ) : (
        <HorseMonogram name={horse.name} coat={horse.coat} size={SIZE} />
      )}
    </View>
  );
}
