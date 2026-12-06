import { useEffect, useMemo, useRef, useState } from "react";
import { ActionSheetIOS, Platform, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { Image } from "@/components/AppImage";
import { FadeInView } from "@/components/FadeInView";
import { colors as staticColors } from "@/theme/colors";
import { useHorses, type Horse } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { horseMood, neoCoatArt, type HorseMood, type MoodResult, type NeoCoat } from "@/horses/livingHorse";
import { neoArt } from "@/horses/livingArt";
import { HORSE_COATS, OTHER_OPTION } from "@/onboarding/options";
import { readJson, writeJson } from "@/lib/localStore";
import { hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { GESTURE_KINDS, gestureDates, gestureToday, type GestureKind } from "@/horses/gestures";
import { recordGesture, useGestureLog } from "@/horses/gestureStore";
import { useHorseTeam } from "@/horses/team";
import { useReceivedBravo, type ReceivedBravoView } from "@/community/useReceivedBravo";
import { LivingHorseArt, type LivingHorseArtHandle } from "@/horses/components/LivingHorseArt";

const FIRST_SEEN_KEY = "living_horse_first_seen_v1";
/** Hauteur du dessin dans la carte (la largeur suit ses proportions). */
const ART_HEIGHT = 156;

/** Humeur, geste du jour, équipe et bravo d'un cheval : partagé par la carte
 * de l'Accueil et l'écran « Mon cheval ». */
export function useLivingHorse(horse: Horse) {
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

  const gestureLog = useGestureLog();
  const result = useMemo(
    () => horseMood({ horseId: horse.id, horseCreatedAt: firstSeen, sessions, appointments, journal, gestures: gestureDates(gestureLog, horse.id) }),
    [horse.id, firstSeen, sessions, appointments, journal, gestureLog]
  );
  const gesture = gestureToday(gestureLog, horse.id)?.kind ?? null;
  // Plus d'une personne autour du cheval : la série est celle de l'équipe.
  const team = useHorseTeam(horse.id).length > 1;
  const bravo = useReceivedBravo(horse);
  const coat = neoCoatArt(horse.coat);
  const ready = firstSeen !== null;

  useEffect(() => {
    if (ready) track("living_horse_viewed", { mood: result.mood, coat, streak_weeks: result.streakWeeks });
    // Une fois par humeur affichée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, result.mood, coat]);

  return { result, gesture, team, bravo, coat, ready, gestureLog };
}

/**
 * Cheval vivant sur l'Accueil (cf. horses/livingHorse.ts) : le cheval dans
 * SA robe, avec l'humeur de la semaine et UNE action douce. Jamais
 * culpabilisant : la plus basse humeur est « il t'attend ».
 */
export function LivingHorseCard({ horse, hideAction = false }: { horse: Horse; hideAction?: boolean }) {
  const { updateHorse } = useHorses();
  const { result, gesture, team, bravo, coat, ready } = useLivingHorse(horse);
  if (!ready) return null;

  const canEditCoat = !horse.sharedRole;

  function chooseCoat() {
    hapticTap();
    const options = HORSE_COATS.filter((c) => c.value !== OTHER_OPTION);
    const apply = (value: string) => {
      hapticSelection();
      track("living_horse_coat_set", { coat: neoCoatArt(value) });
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
      gesture={gesture}
      team={team}
      bravo={bravo}
      onGesture={(kind) => {
        if (!recordGesture(horse.id, kind)) return;
        hapticSuccess();
        track("living_horse_gesture", { kind, mood_before: result.mood });
      }}
      onChooseCoat={canEditCoat && !horse.coat ? chooseCoat : undefined}
      onOpen={() => {
        track("living_horse_opened", { mood: result.mood });
        router.push(`/horse/${horse.id}/cheval`);
      }}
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
  gesture = null,
  team = false,
  bravo = null,
  onGesture,
  onChooseCoat,
  onPlan,
  onOpen,
  artHeight = ART_HEIGHT,
}: {
  name: string;
  coat: NeoCoat;
  result: MoodResult;
  /** Geste du jour déjà fait (cf. horses/gestures.ts). */
  gesture?: GestureKind | null;
  /** Cheval suivi à plusieurs : la série est celle de l'équipe. */
  team?: boolean;
  /** Dernier bravo reçu de l'équipe (cf. community/useReceivedBravo.ts). */
  bravo?: ReceivedBravoView | null;
  /** Absent : pas de geste du jour proposé. */
  onGesture?: (kind: GestureKind) => void;
  onChooseCoat?: () => void;
  /** Absent : pas de bouton (l'Accueil propose déjà de planifier). */
  onPlan?: () => void;
  /** Ouvre l'écran « Mon cheval » ; absent sur cet écran lui-même. */
  onOpen?: () => void;
  artHeight?: number;
}) {
  const text = moodText(result.mood, name, result.streakWeeks, result.daysSinceActivity, team);
  const title = gesture && result.gestureToday && result.mood === "content" && result.daysSinceActivity !== 0 ? gestureTitle(gesture, name) : text.title;
  const line = result.jokerHolding
    ? t("Un fer porte-bonheur tient ta série de {n} semaines : une séance, un soin ou un souvenir cette semaine la garde.", { n: result.streakWeeks })
    : gesture && result.gestureToday && result.daysSinceActivity !== 0
      ? t("Note aussi la séance ou le soin du jour : c'est ce qui fait la série.")
      : text.line;
  const action = text.action;
  // Scène animée (respiration, étincelles, réactions) : cf. LivingHorseArt.
  const artRef = useRef<LivingHorseArtHandle>(null);
  const art = neoArt(result.mood, coat);

  return (
    <FadeInView delay={50}>
      {/* Carte « nuit » (décision du 2026-11-30) : le dessin porte ce fond,
          la carte le prolonge ; fixe quelle que soit la palette choisie. */}
      <View className="gap-3 overflow-hidden rounded-card bg-night p-4 shadow-card">
      {art ? <Image source={art.backdrop} style={StyleSheet.absoluteFill} contentFit="fill" accessibilityElementsHidden /> : null}
      <View className="flex-row items-center gap-3">
        <LivingHorseArt ref={artRef} mood={result.mood} coat={coat} height={artHeight} onTouch={() => track("living_horse_touched", {})} />
        <View className="flex-1 gap-1">
          {onOpen ? (
            <TouchableOpacity
              onPress={() => {
                hapticTap();
                onOpen();
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`${title}. ${line}`}
              accessibilityHint={t("Ouvre la page de {name}", { name })}
            >
              <Text className="text-body font-display text-on-night" numberOfLines={2}>
                {title}
              </Text>
              <Text className="text-footnote text-on-night-muted">{line}</Text>
              <Text className="pt-1 text-footnote font-bold text-night-accent">{t("Voir {name} ›", { name })}</Text>
            </TouchableOpacity>
          ) : (
            <View accessible accessibilityLabel={`${title}. ${line}`}>
              <Text className="text-body font-display text-on-night" numberOfLines={2}>
                {title}
              </Text>
              <Text className="text-footnote text-on-night-muted">{line}</Text>
            </View>
          )}
          {bravo ? (
            <TouchableOpacity
              onPress={() => {
                hapticTap();
                track("bravo_received_opened", { target: bravo.targetType });
                bravo.dismiss();
                router.push({ pathname: "/comments", params: { horseId: bravo.horseId, targetType: bravo.targetType, targetId: bravo.targetId } });
              }}
              accessibilityRole="button"
              className="flex-row items-center gap-2 pt-1"
            >
              <MaterialCommunityIcons name="hand-clap" size={16} color={staticColors.nightAccent} accessibilityElementsHidden />
              <Text className="flex-1 text-footnote font-semibold text-on-night" numberOfLines={2}>
                {bravoText(bravo)}
              </Text>
            </TouchableOpacity>
          ) : null}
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
                <Text className="text-footnote font-bold text-night-accent">{action}</Text>
              </TouchableOpacity>
            ) : null}
            {onChooseCoat ? (
              <TouchableOpacity onPress={onChooseCoat} hitSlop={8} accessibilityRole="button">
                <Text className="text-footnote font-semibold text-on-night-muted">{t("Choisir sa robe")}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </View>
      {/* Gestes du jour : sur une ligne, en pleine largeur sous le dessin
          (dans la colonne du texte, « Câlin » passait à la ligne). */}
      {onGesture && !gesture ? (
        <View className="flex-row gap-2" accessibilityRole="toolbar">
          {GESTURE_KINDS.map((kind) => (
            <TouchableOpacity
              key={kind}
              onPress={() => {
                artRef.current?.react(kind);
                onGesture(kind);
              }}
              accessibilityRole="button"
              accessibilityLabel={GESTURE_META[kind].a11y(name)}
              className="flex-1 flex-row items-center justify-center gap-1 rounded-full border border-on-night/20 bg-on-night/10 px-2 py-2"
            >
              <MaterialCommunityIcons name={GESTURE_META[kind].icon} size={16} color={staticColors.nightAccent} accessibilityElementsHidden />
              <Text className="text-footnote font-semibold text-on-night" numberOfLines={1} adjustsFontSizeToFit>
                {GESTURE_META[kind].label()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      </View>
    </FadeInView>
  );
}

/** Textes de l'humeur, sans accord de genre (un cheval peut être une jument). */
export function moodText(
  mood: HorseMood,
  name: string,
  streakWeeks: number,
  daysSince: number | null,
  team: boolean
): { title: string; line: string; action: string | null } {
  switch (mood) {
    case "rayonnant":
      return {
        title: t("{name} rayonne", { name }),
        line: team
          ? t("{n} semaines d'affilée avec toute son équipe. Continuez comme ça.", { n: streakWeeks })
          : t("{n} semaines d'affilée ensemble. Continuez comme ça.", { n: streakWeeks }),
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

type IconName = "carrot" | "brush" | "heart-outline";

/** Gestes du jour : un toucher, un mot doux (sans accord de genre). */
export const GESTURE_META: Record<GestureKind, { icon: IconName; label: () => string; a11y: (name: string) => string }> = {
  carotte: { icon: "carrot", label: () => t("Carotte"), a11y: (name) => t("Donner une carotte à {name}", { name }) },
  pansage: { icon: "brush", label: () => t("Pansage"), a11y: (name) => t("Faire un pansage à {name}", { name }) },
  calin: { icon: "heart-outline", label: () => t("Câlin"), a11y: (name) => t("Faire un câlin à {name}", { name }) },
};

export function gestureTitle(kind: GestureKind, name: string): string {
  switch (kind) {
    case "carotte":
      return t("{name} a croqué sa carotte", { name });
    case "pansage":
      return t("{name} brille après son pansage", { name });
    case "calin":
      return t("{name} a eu son câlin", { name });
  }
}

function bravoText(b: ReceivedBravoView): string {
  const what = b.targetType === "journal" ? t("ton souvenir") : t("ta séance");
  return b.others > 0
    ? t("{name} et {n} autre{s} t'ont dit bravo pour {what}", { name: b.name, n: b.others, s: b.others > 1 ? "s" : "", what })
    : t("{name} t'a dit bravo pour {what}", { name: b.name, what });
}
