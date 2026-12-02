import { useMemo, useRef } from "react";
import { ActionSheetIOS, Platform, StyleSheet, TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Text } from "@/components/AppText";
import { Image } from "@/components/AppImage";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { SubScreenHeader } from "@/components/SubScreenHeader";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { IconChip } from "@/components/IconChip";
import { useHorses } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { GESTURE_META, gestureTitle, moodText, useLivingHorse } from "@/horses/components/LivingHorseCard";
import { LivingHorseArt, type LivingHorseArtHandle } from "@/horses/components/LivingHorseArt";
import { HorseMilestonesCard } from "@/horses/components/HorseMilestonesCard";
import { neoArt } from "@/horses/livingArt";
import { neoCoatArt } from "@/horses/livingHorse";
import { GESTURE_KINDS, type GestureKind } from "@/horses/gestures";
import { recordGesture } from "@/horses/gestureStore";
import { gesturesThisMonth, whyMood } from "@/horses/livingStory";
import { ONBOARDING_COATS } from "@/onboarding/coats";
import { monthChallenge } from "@/progress/monthChallenge";
import { challengeLine } from "@/progress/challengeText";
import { colors as staticColors } from "@/theme/colors";
import { useThemeColors } from "@/theme/ThemeProvider";
import { hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const CARD = "rounded-card border border-border bg-surface p-5 shadow-card";

/**
 * « Mon cheval » (1.4.0) : la page du cheval vivant, comme le compagnon de
 * Finch. Grande scène animée, son humeur et POURQUOI, les gestes du jour, ce
 * mois-ci, le défi, les badges, et sa robe. Ouverte depuis la carte de
 * l'Accueil. Jamais culpabilisante : rien ne se perd, le repos compte.
 */
export default function HorseLivingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { horses, updateHorse } = useHorses();
  const horse = horses.find((h) => h.id === id);
  if (!horse) {
    return (
      <Screen>
        <SubScreenHeader title={t("Cheval introuvable")} />
      </Screen>
    );
  }
  return <LivingScreen horse={horse} updateHorse={updateHorse} />;
}

function LivingScreen({ horse, updateHorse }: { horse: NonNullable<ReturnType<typeof useHorses>["horses"][number]>; updateHorse: ReturnType<typeof useHorses>["updateHorse"] }) {
  const colors = useThemeColors();
  const { sessions } = useSessions();
  const { appointments, journal } = useAgenda();
  const { result, gesture, team, coat, ready, gestureLog } = useLivingHorse(horse);
  const artRef = useRef<LivingHorseArtHandle>(null);
  const now = useMemo(() => new Date(), []);
  const challenge = useMemo(
    () => monthChallenge({ horseId: horse.id, sessions, appointments, journal, now }),
    [horse.id, sessions, appointments, journal, now]
  );
  const month = useMemo(() => gesturesThisMonth(gestureLog, horse.id, now), [gestureLog, horse.id, now]);
  const name = horse.name;

  if (!ready) return null;

  const text = moodText(result.mood, name, result.streakWeeks, result.daysSinceActivity, team);
  const title = gesture && result.gestureToday && result.mood === "content" && result.daysSinceActivity !== 0 ? gestureTitle(gesture, name) : text.title;
  const reasons = whyMood(result);
  const art = neoArt(result.mood, coat);
  const canEditCoat = !horse.sharedRole;

  function doGesture(kind: GestureKind) {
    artRef.current?.react(kind);
    if (!recordGesture(horse.id, kind)) return;
    hapticSuccess();
    track("living_horse_gesture", { kind, mood_before: result.mood, screen: "living" });
  }

  function chooseCoat() {
    hapticTap();
    const apply = (value: string) => {
      hapticSelection();
      track("living_horse_coat_set", { coat: neoCoatArt(value) });
      const { id: _id, emoji: _emoji, photoPath: _photoPath, isPrimary: _isPrimary, sharedRole: _sharedRole, sharedFullAccess: _full, photoRemoved: _removed, ...rest } = horse;
      updateHorse(horse.id, { ...rest, coat: value });
    };
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: t("Quelle est la robe de {name} ?", { name }),
          options: [...ONBOARDING_COATS.map((c) => c.label), t("Annuler")],
          cancelButtonIndex: ONBOARDING_COATS.length,
        },
        (i) => {
          if (i < ONBOARDING_COATS.length) apply(ONBOARDING_COATS[i].value);
        }
      );
    } else {
      router.push(`/edit-horse-modal?id=${horse.id}`);
    }
  }

  return (
    <Screen>
      <FadeInView>
        <SubScreenHeader title={t("Le coin de {name}", { name })} titleAccent={name} />
      </FadeInView>

      {/* Grande scène « nuit », fixe quelle que soit la palette (carte forte). */}
      <FadeInView delay={40}>
        <View className="items-center gap-4 overflow-hidden rounded-card bg-night px-5 pb-5 pt-6 shadow-card">
          {art ? <Image source={art.backdrop} style={StyleSheet.absoluteFill} contentFit="fill" accessibilityElementsHidden /> : null}
          <LivingHorseArt ref={artRef} mood={result.mood} coat={coat} height={230} onTouch={() => track("living_horse_touched", { screen: "living" })} />
          <View className="items-center gap-1" accessible accessibilityLabel={`${title}. ${text.line}`}>
            <Text className="text-center text-title3 font-display text-on-night">{title}</Text>
            <Text className="text-center text-subhead text-on-night-muted">{text.line}</Text>
          </View>
          {gesture ? (
            <View className="flex-row items-center gap-2 rounded-full bg-on-night/10 px-4 py-2">
              <MaterialCommunityIcons name={GESTURE_META[gesture].icon} size={16} color={staticColors.nightAccent} />
              <Text className="text-footnote font-semibold text-on-night">
                {t("Geste du jour : {kind}. À demain !", { kind: GESTURE_META[gesture].label().toLowerCase() })}
              </Text>
            </View>
          ) : (
            <View className="w-full flex-row gap-2" accessibilityRole="toolbar">
              {GESTURE_KINDS.map((kind) => (
                <TouchableOpacity
                  key={kind}
                  onPress={() => doGesture(kind)}
                  accessibilityRole="button"
                  accessibilityLabel={GESTURE_META[kind].a11y(name)}
                  className="flex-1 flex-row items-center justify-center gap-1 rounded-full border border-on-night/20 bg-on-night/10 px-2 py-3"
                >
                  <MaterialCommunityIcons name={GESTURE_META[kind].icon} size={16} color={staticColors.nightAccent} />
                  <Text className="text-footnote font-semibold text-on-night" numberOfLines={1} adjustsFontSizeToFit>
                    {GESTURE_META[kind].label()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Text className="text-caption text-on-night-muted">{t("Touche {name} pour lui dire bonjour.", { name })}</Text>
        </View>
      </FadeInView>

      {/* Pourquoi cette humeur : la mécanique dite simplement. */}
      <FadeInView delay={80}>
        <View className={`${CARD} gap-3`}>
          <Text className="text-body font-semibold text-text">{t("Pourquoi cette humeur ?")}</Text>
          {reasons.map((r) => (
            <View key={r.key} className="flex-row items-center gap-3" accessible accessibilityLabel={r.text}>
              <IconChip name={r.icon} color={colors.primary} size={36} />
              <Text className="flex-1 text-subhead text-text">{r.text}</Text>
            </View>
          ))}
          <Text className="text-footnote text-muted">
            {t("Une séance, un soin, un souvenir ou un jour de repos : tout ce que tu fais pour {name} compte, et rien ne se perd.", { name })}
          </Text>
        </View>
      </FadeInView>

      {/* Ce mois-ci : gestes et défi. */}
      <FadeInView delay={120}>
        <View className={`${CARD} gap-3`}>
          <Text className="text-body font-semibold text-text">{t("Ce mois-ci")}</Text>
          <Text className="text-subhead text-text">{challengeLine(challenge)}</Text>
          <View className="h-2 overflow-hidden rounded-full bg-highlight">
            <View className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(4, Math.round((Math.min(challenge.count, challenge.target) / challenge.target) * 100))}%` }} />
          </View>
          <View className="flex-row gap-2">
            {GESTURE_KINDS.map((kind) => (
              <View key={kind} className="flex-1 items-center gap-1 rounded-field bg-highlight py-3" accessible accessibilityLabel={`${GESTURE_META[kind].label()} : ${month[kind]}`}>
                <MaterialCommunityIcons name={GESTURE_META[kind].icon} size={20} color={colors.primary} />
                <Text className="font-display text-title3 text-text">{month[kind]}</Text>
                <Text className="text-caption font-semibold text-muted">{GESTURE_META[kind].label()}</Text>
              </View>
            ))}
          </View>
          <TouchableOpacity onPress={() => router.push(`/horse/${horse.id}/progression`)} accessibilityRole="link" hitSlop={8}>
            <Text className="text-subhead font-semibold text-link">{t("Voir sa progression ›")}</Text>
          </TouchableOpacity>
        </View>
      </FadeInView>

      <FadeInView delay={160}>
        <HorseMilestonesCard horseId={horse.id} horseName={name} sessions={sessions} appointments={appointments} journal={journal} />
      </FadeInView>

      {canEditCoat ? (
        <FadeInView delay={200}>
          <TouchableOpacity onPress={chooseCoat} className={`${CARD} flex-row items-center gap-3`} accessibilityRole="button">
            <IconChip name="palette-outline" color={colors.primary} />
            <View className="flex-1">
              <Text className="text-body font-semibold text-text">{t("Sa robe")}</Text>
              <Text className="text-subhead text-muted">{horse.coat || t("À choisir pour le dessiner")}</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </FadeInView>
      ) : null}
    </Screen>
  );
}
