import { useEffect, useState } from "react";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { markMilestoneCelebrated } from "@/horses/components/MilestoneWatcher";
import { Animated, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { router, type Href } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { animateNextLayout, prefersReducedMotion } from "@/lib/motion";
import { sessionDoneMessage, weekProgress } from "@/lib/progress";
import { computeMilestones, newlyUnlocked, nextAfter } from "@/horses/milestones";
import { nextGoalText } from "@/horses/nextGoalText";
import { BadgeMedal } from "@/horses/components/HorseMilestonesCard";
import { useAgenda } from "@/agenda/store";
import { useHorses } from "@/horses/store";
import { track } from "@/lib/analytics";
import { suggestNextSession } from "@/sessions/nextSession";
import { isoDay, WEEK_DAYS_FULL } from "@/lib/dateFormat";
import { LANG, t } from "@/i18n";

/** Combien de temps l'invite reste à l'écran. Assez pour être vue et
 * comprise (deux actions possibles), assez peu pour ne pas encombrer un
 * écran qu'on parcourt. */
const PROMPT_MS = 10000;

/**
 * « Séance faite ✓ — un mot dessus ? »
 *
 * Une séance et une entrée de journal décrivent le même moment, mais vivaient
 * dans deux silos : raconter sa séance obligeait à tout ressaisir dans un
 * autre onglet, et le journal restait vide. Cocher une séance est justement
 * l'instant où l'on a quelque chose à en dire.
 *
 * Volontairement une INVITE et non une étape obligatoire : cocher reste un
 * geste d'un seul appui, l'invite s'efface toute seule, et rien n'est créé
 * tant que l'utilisateur ne l'a pas remplie (cf. app/session-note-modal.tsx).
 * Elle n'apparaît qu'en cochant — décocher une séance ne propose rien.
 *
 * Elle propose aussi « Planifier {jour} » quand aucune séance n'est prévue
 * pour ce cheval (cf. sessions/nextSession.ts) : c'est l'instant où l'on
 * pense à la suivante, et la séance planifiée apporte son propre rappel.
 */
export function useSessionDonePrompt() {
  const { toggleCompleted } = useSessions();
  const [prompted, setPrompted] = useState<TrainingSession | null>(null);

  useEffect(() => {
    if (!prompted) return;
    const timer = setTimeout(() => {
      animateNextLayout();
      setPrompted(null);
    }, PROMPT_MS);
    return () => clearTimeout(timer);
  }, [prompted]);

  /** À appeler à la place de `toggleCompleted` partout où une séance se coche. */
  function toggleSessionDone(session: TrainingSession) {
    // Cocher est LE geste quotidien de l'app : il doit se sentir. Décocher
    // reste discret.
    if (session.completed) hapticTap();
    else hapticSuccess();
    animateNextLayout();
    toggleCompleted(session.id);
    // `session.completed` est l'état AVANT bascule : on ne propose un mot que
    // quand la séance vient d'être marquée faite.
    setPrompted(session.completed ? null : session);
  }

  return { toggleSessionDone, prompted, dismissPrompt: () => setPrompted(null) };
}

/** Bandeau de l'invite (cf. useSessionDonePrompt). Ne rend rien sans invite
 * en cours, pour que les écrans puissent le poser sans condition. */
export function SessionDonePrompt({
  session,
  onDismiss,
}: {
  session: TrainingSession | null;
  onDismiss: () => void;
}) {
  if (!session) return null;
  // Remonté à chaque nouvelle séance cochée (`key`) : la coche rejoue son
  // animation au lieu de rester figée d'une séance à l'autre.
  return <SessionDoneBanner key={session.id} session={session} onDismiss={onDismiss} />;
}

function SessionDoneBanner({ session, onDismiss }: { session: TrainingSession; onDismiss: () => void }) {
  const colors = useThemeColors();
  const { sessions } = useSessions();
  // Lu dans le store (déjà à jour) plutôt que sur `session`, qui est l'état
  // d'avant la bascule.
  const { horses } = useHorses();
  // Mêmes données que la carte des badges (HorseMilestonesCard) : soins et
  // souvenirs font aussi vivre la série, le toast et la carte s'accordent.
  const { appointments, journal } = useAgenda();
  const programBlocks = useProgramBlocks();
  const progress = sessionDoneMessage(weekProgress(sessions, session.horseId, session.date));
  // Badge obtenu grâce à CETTE séance (10 séances, 10 heures…) : il passe avant
  // le message de la semaine. Calculé une fois, au montage du bandeau.
  const [{ milestone, next }] = useState(() => {
    if (!session.horseId) return { milestone: null, next: null };
    const before = sessions.map((s) => (s.id === session.id ? { ...s, completed: false } : s));
    const after = computeMilestones({ horseId: session.horseId, sessions, appointments, journal, programBlocks });
    const unlocked = newlyUnlocked(computeMilestones({ horseId: session.horseId, sessions: before, appointments, journal, programBlocks }), after)[0];
    // Annoncé ici : MilestoneWatcher ne le fêtera pas une seconde fois.
    if (unlocked) markMilestoneCelebrated(session.horseId, unlocked.id);
    // Le suivant s'enchaîne aussitôt, déjà commencé (« 25 séances : 10/25 »).
    return { milestone: unlocked ?? null, next: unlocked ? nextAfter(after, unlocked) : null };
  });
  const horseName = horses.find((h) => h.id === session.horseId)?.name;
  // Calculée une fois, au montage : la séance qu'on planifierait ensuite ne
  // doit pas faire disparaître le bouton pendant qu'on le touche.
  const [nextDate] = useState(() => suggestNextSession(session, sessions));
  useEffect(() => {
    if (nextDate) track("next_session_suggested", { gap_days: Math.round((nextDate.getTime() - session.date.getTime()) / 86_400_000) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!milestone) return;
    track("milestone_unlocked", { milestone: milestone.id });
  }, [milestone]);
  const text = milestone
    ? t("Nouveau badge{v} : {v2}", { v: horseName ? ` avec ${horseName}` : "", v2: milestone.title.toLowerCase() }) +
      (next ? ` · ${nextGoalText(next)}` : "")
    : progress.text;
  const weekComplete = !!milestone || progress.weekComplete;
  const [scale] = useState(() => new Animated.Value(prefersReducedMotion() ? 1 : 0.4));
  useEffect(() => {
    if (prefersReducedMotion()) return;
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 16 }).start();
  }, [scale]);

  return (
    <View
      className={`flex-row items-center gap-3 rounded-card p-4 ${weekComplete ? "bg-success/25" : "bg-success/15"}`}
      accessibilityLiveRegion="polite"
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        {milestone ? (
          // Le médaillon dessiné du badge : le toucher l'ouvre en grand.
          <TouchableOpacity
            onPress={() => {
              hapticTap();
              onDismiss();
              openBadge(session.horseId, milestone.id);
            }}
            accessibilityRole="button"
            accessibilityLabel={t("Voir le badge")}
          >
            <BadgeMedal milestone={milestone} size={36} />
          </TouchableOpacity>
        ) : weekComplete ? (
          <MaterialCommunityIcons name="star-circle-outline" size={24} color={colors.success} />
        ) : (
          <MaterialCommunityIcons name="check-circle" size={20} color={colors.success} />
        )}
      </Animated.View>
      <View className="flex-1 gap-2">
        <Text className={`text-footnote text-text ${weekComplete ? "font-semibold" : ""}`}>
          {text}
          {nextDate || milestone ? "" : t(" Un mot dessus ?")}
        </Text>
        {milestone ? (
          <TouchableOpacity
            onPress={() => {
              hapticTap();
              onDismiss();
              openBadge(session.horseId, milestone.id);
            }}
            hitSlop={8}
            accessibilityRole="button"
            className="self-start"
          >
            <Text className="text-footnote font-bold text-success">{t("Voir le badge")}</Text>
          </TouchableOpacity>
        ) : null}
        {nextDate ? (
          <View className="flex-row flex-wrap gap-4">
            <TouchableOpacity
              onPress={() => {
                hapticTap();
                track("next_session_planned", {});
                onDismiss();
                router.navigate({
                  pathname: "/(tabs)/planning",
                  params: { openForm: "session", from: session.id, date: isoDay(nextDate), ts: String(Date.now()) },
                });
              }}
              hitSlop={8}
              accessibilityRole="button"
              className="flex-row items-center gap-1"
            >
              <MaterialCommunityIcons name="calendar-plus" size={16} color={colors.success} />
              <Text className="text-footnote font-bold text-success">{planLabel(nextDate)}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                onDismiss();
                router.push(`/session-note-modal?sessionId=${session.id}`);
              }}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text className="text-footnote font-semibold text-success">{t("Écrire un mot")}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
      {nextDate ? null : (
        <TouchableOpacity
          onPress={() => {
            onDismiss();
            router.push(`/session-note-modal?sessionId=${session.id}`);
          }}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text className="text-footnote font-bold text-success">{t("Écrire")}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

/** Ouvre le badge en grand (app/badge-unlocked.tsx), sur demande : cocher
 * une séance reste un geste d'un seul appui, rien ne s'ouvre tout seul. */
function openBadge(horseId: string | null, milestoneId: string) {
  // Chemin écrit en entier : les types de routes se régénèrent au prochain
  // `expo start` (nouvel écran).
  router.push(`/badge-unlocked?horseId=${encodeURIComponent(horseId ?? "")}&id=${encodeURIComponent(milestoneId)}` as Href);
}

/** « Planifier demain » ou « Planifier jeudi » (la date suggérée est dans
 * les 7 jours, le jour de la semaine suffit). */
function planLabel(date: Date): string {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (date.getTime() === tomorrow.getTime()) return t("Planifier demain");
  const name = WEEK_DAYS_FULL[(date.getDay() + 6) % 7];
  const lower = LANG === "fr" ? name.toLowerCase() : name;
  // Même jour de la semaine qu'aujourd'hui (écart de 7 jours) : « jeudi »
  // se lirait comme aujourd'hui.
  const day = date.getDay() === now.getDay() ? t("{day} prochain", { day: lower }) : lower;
  return t("Planifier {day}", { day });
}
