import { useMemo } from "react";
import { TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { PrimaryButton } from "@/components/onboarding";
import { SESSION_META } from "@/lib/sessionContent";
import { ACTIVITY_META } from "@/agenda/store";
import type { Horse } from "@/horses/store";
import type { TrainingSession } from "@/sessions/store";
import { useCoachContext } from "@/coach/useCoachContext";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { activeBlock } from "@/coach/programHistory";
import { blockSessionCheck, blockState, blockWeekAt } from "@/coach/programBlock";
import { useHorsePremium } from "@/subscription/useHorsePremium";
import { homeHero } from "@/today/homeHero";
import { hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const mondayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));

/** La séance d'aujourd'hui pour le gros bouton (today/homeHero.ts), ou null :
 * l'Accueil montre alors la carte « Ton coach » à sa place. */
export function useHomeHero(horse: Horse | null, sessions: TrainingSession[], now: Date) {
  const ctx = useCoachContext(horse);
  const blocks = useProgramBlocks();
  const detailUnlocked = useHorsePremium(horse);
  return useMemo(() => {
    if (!horse) return { hero: null, blockId: null };
    const running = activeBlock(blocks, horse.id, now);
    const blockWeek = running && ctx && blockState(running, ctx, now) === "active" ? blockWeekAt(running, mondayOf(now), ctx.sessions, now) : null;
    const due = blockWeek?.next;
    const check = due && ctx ? blockSessionCheck(due, ctx) : null;
    return { hero: homeHero({ sessions, blockWeek, check, detailUnlocked, now }), blockId: running?.id ?? null };
  }, [blocks, horse, ctx, sessions, detailUnlocked, now]);
}

/**
 * Le gros bouton de l'Accueil : la séance d'aujourd'hui, en grand, avec UNE
 * action (décision du 2026-12-12).
 */
export function HomeHeroCard({
  horse,
  sessions,
  hero,
  onToggleDone,
}: {
  horse: Horse;
  /** Séances du cheval affiché. */
  sessions: TrainingSession[];
  hero: ReturnType<typeof useHomeHero>;
  onToggleDone: (session: TrainingSession) => void;
}) {
  const h = hero.hero;
  if (!h) return null;
  const session = h.sessionId ? (sessions.find((s) => s.id === h.sessionId) ?? null) : null;
  const title = h.programType
    ? SESSION_META[h.programType].title
    : session
      ? session.customActivityLabel?.trim() || ACTIVITY_META[session.activityType]?.label || t("Séance")
      : t("Séance");
  const detail = h.durationMin ? t("{n} min avec {name}", { n: h.durationMin, name: horse.name }) : t("Avec {name}", { name: horse.name });

  function start() {
    track("home_hero_tapped", { action: h!.guidedIds ? "guided" : "ride", from_program: !!h!.programWeek });
    if (h!.guidedIds) {
      router.push({ pathname: "/guided-session", params: { ids: h!.guidedIds.join(","), horseId: horse.id, ...(h!.durationMin ? { min: String(h!.durationMin) } : {}) } });
      return;
    }
    router.push({ pathname: "/ride", params: h!.sessionId ? { sessionId: h!.sessionId } : {} });
  }

  return (
    <View key="home-hero" className="gap-4 rounded-card border border-border bg-surface p-5 shadow-card">
      <View className="gap-1">
        <Text className="text-caption font-bold uppercase tracking-wide text-muted">
          {h.programWeek ? t("Aujourd'hui · semaine {week} sur {total} de son programme", { week: h.programWeek.index, total: h.programWeek.total }) : t("Aujourd'hui")}
        </Text>
        <Text className="font-display text-title2 text-text" accessibilityRole="header">
          {title}
        </Text>
        <Text className="text-subhead text-muted">{detail}</Text>
      </View>
      {h.lighterReason ? <Text className="text-footnote text-text">{t("En plus léger : {reason}", { reason: h.lighterReason })}</Text> : null}
      <PrimaryButton testID="home-hero-start" label={h.guidedIds ? t("Suivre pas à pas") : t("Démarrer la séance")} onPress={start} />
      {session || (h.programWeek && hero.blockId) ? (
        <View className="flex-row items-center justify-center gap-6">
          {session ? (
            <TouchableOpacity
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                hapticTap();
                track("home_hero_tapped", { action: "done", from_program: !!h.programWeek });
                onToggleDone(session);
              }}
            >
              <Text className="text-subhead font-semibold text-link">{t("C'est fait")}</Text>
            </TouchableOpacity>
          ) : null}
          {h.programWeek && hero.blockId ? (
            <TouchableOpacity
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                hapticTap();
                track("coach_program_entry", { from: "home_hero" });
                router.push({ pathname: "/program", params: { block: hero.blockId! } });
              }}
            >
              <Text className="text-subhead font-semibold text-link">{t("Voir son programme")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
