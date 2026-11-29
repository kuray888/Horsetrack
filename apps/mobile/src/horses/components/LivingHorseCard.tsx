import { useEffect, useMemo, useState } from "react";
import { ActionSheetIOS, Animated, Platform, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Image } from "@/components/AppImage";
import { FadeInView } from "@/components/FadeInView";
import { colors as staticColors } from "@/theme/colors";
import { useHorses, type Horse } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { coatArt, horseMood, type CoatArt, type HorseMood, type MoodResult } from "@/horses/livingHorse";
import { LIVING_ART } from "@/horses/livingArt";
import { HORSE_COATS, OTHER_OPTION } from "@/onboarding/options";
import { readJson, writeJson } from "@/lib/localStore";
import { prefersReducedMotion } from "@/lib/motion";
import { hapticSelection, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const FIRST_SEEN_KEY = "living_horse_first_seen_v1";
/** Disque clair derrière le dessin, le même dans toutes les palettes : les
 * crins et les jambes foncés disparaîtraient sur un fond sombre. */
const DISC = staticColors.background;

/**
 * Cheval vivant sur l'Accueil (cf. horses/livingHorse.ts) : le cheval dans
 * SA robe, avec l'humeur de la semaine et UNE action douce. Jamais
 * culpabilisant : la plus basse humeur est « il t'attend ».
 */
export function LivingHorseCard({ horse, hideAction = false }: { horse: Horse; hideAction?: boolean }) {
  const { updateHorse } = useHorses();
  const { sessions } = useSessions();
  const { appointments, journal } = useAgenda();

  // Première apparition de ce cheval sur cet appareil ≈ son arrivée : un
  // cheval tout neuf n'« attend » jamais (pas de date de création locale).
  const [firstSeen, setFirstSeen] = useState<Date | null>(null);
  useEffect(() => {
    let cancelled = false;
    void readJson<Record<string, string>>(FIRST_SEEN_KEY, {}).then((map) => {
      if (cancelled) return;
      const known = map[horse.id];
      if (known) setFirstSeen(new Date(known));
      else {
        const now = new Date();
        setFirstSeen(now);
        void writeJson(FIRST_SEEN_KEY, { ...map, [horse.id]: now.toISOString() });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [horse.id]);

  const result = useMemo(
    () => horseMood({ horseId: horse.id, horseCreatedAt: firstSeen, sessions, appointments, journal }),
    [horse.id, firstSeen, sessions, appointments, journal]
  );
  const coat = coatArt(horse.coat);
  const ready = firstSeen !== null;

  useEffect(() => {
    if (ready) track("living_horse_viewed", { mood: result.mood, coat, streak_weeks: result.streakWeeks });
    // Une fois par humeur affichée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, result.mood, coat]);

  if (!ready) return null;

  const canEditCoat = !horse.sharedRole;

  function chooseCoat() {
    hapticTap();
    const options = HORSE_COATS.filter((c) => c.value !== OTHER_OPTION);
    const apply = (value: string) => {
      hapticSelection();
      track("living_horse_coat_set", { coat: coatArt(value) });
      const { id: _id, emoji: _emoji, photoPath: _photoPath, isPrimary: _isPrimary, sharedRole: _sharedRole, sharedFullAccess: _full, photoRemoved: _removed, ...rest } = horse;
      updateHorse(horse.id, { ...rest, coat: value });
    };
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: t("Quelle est la robe de {name} ?", { name: horse.name }), options: [...options.map((o) => o.label), t("Annuler")], cancelButtonIndex: options.length },
        (i) => {
          if (i < options.length) apply(options[i].value);
        }
      );
    } else {
      router.push(`/edit-horse-modal?id=${horse.id}`);
    }
  }

  return (
    <LivingHorseView
      name={horse.name}
      coat={coat}
      result={result}
      onChooseCoat={canEditCoat && !horse.coat ? chooseCoat : undefined}
      onPlan={hideAction ? undefined : () => {
        track("living_horse_cta", { mood: result.mood });
        router.navigate({ pathname: "/(tabs)/planning", params: { openForm: "session", ts: String(Date.now()) } });
      }}
    />
  );
}

/** Affichage seul (sans données), aussi utilisé par app/dev-preview.tsx. */
export function LivingHorseView({
  name,
  coat,
  result,
  onChooseCoat,
  onPlan,
}: {
  name: string;
  coat: CoatArt;
  result: MoodResult;
  onChooseCoat?: () => void;
  /** Absent : pas de bouton (l'Accueil propose déjà de planifier). */
  onPlan?: () => void;
}) {
  const { title, line, action } = moodText(result.mood, name, result.streakWeeks, result.daysSinceActivity);

  // Petite respiration à chaque changement d'humeur (figée si « Réduire les animations »).
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (prefersReducedMotion()) return;
    scale.setValue(0.92);
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 12, bounciness: 10 }).start();
  }, [result.mood, scale]);

  return (
    <FadeInView delay={50}>
      <View className="flex-row items-center gap-4 rounded-card bg-surface p-4 shadow-card">
        <Animated.View
          style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: DISC, transform: [{ scale }] }}
          className="items-center justify-center"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Image source={LIVING_ART[result.mood][coat]} style={{ width: 100, height: 100 }} contentFit="contain" />
        </Animated.View>
        <View className="flex-1 gap-1">
          <View accessible accessibilityLabel={`${title}. ${line}`}>
            <Text className="text-body font-display text-text" numberOfLines={2}>
              {title}
            </Text>
            <Text className="text-footnote text-muted">{line}</Text>
          </View>
          <View className="flex-row flex-wrap gap-x-4 gap-y-1 pt-1">
            {action && onPlan ? (
              <TouchableOpacity
                onPress={() => {
                  hapticTap();
                  onPlan();
                }}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text className="text-footnote font-bold text-link">{action}</Text>
              </TouchableOpacity>
            ) : null}
            {onChooseCoat ? (
              <TouchableOpacity onPress={onChooseCoat} hitSlop={8} accessibilityRole="button">
                <Text className="text-footnote font-semibold text-muted">{t("Choisir sa robe")}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </View>
    </FadeInView>
  );
}

/** Textes de l'humeur, sans accord de genre (un cheval peut être une jument). */
function moodText(
  mood: HorseMood,
  name: string,
  streakWeeks: number,
  daysSince: number | null
): { title: string; line: string; action: string | null } {
  switch (mood) {
    case "rayonnant":
      return {
        title: t("{name} rayonne", { name }),
        line: t("{n} semaines d'affilée ensemble. Continuez comme ça.", { n: streakWeeks }),
        action: null,
      };
    case "content":
      return { title: t("{name} est de bonne humeur", { name }), line: t("Une belle journée ensemble."), action: null };
    case "calme":
      return daysSince !== null && daysSince <= 1
        ? { title: t("{name} se repose", { name }), line: t("Le repos fait partie du travail."), action: null }
        : { title: t("{name} profite du calme", { name }), line: t("Une séance, une balade ou un pansage ?"), action: t("Planifier une séance") };
    case "attend":
      return {
        title: t("{name} t'attend", { name }),
        line:
          daysSince === null
            ? t("Note une première séance, une balade ou un soin.")
            : t("Rien de noté depuis {n} jours. Une balade ou un pansage, tout compte.", { n: daysSince }),
        action: t("Planifier une séance"),
      };
  }
}
