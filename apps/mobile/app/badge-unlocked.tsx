import { useEffect, useMemo, useState } from "react";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { Animated, Share, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { BadgeMedal } from "@/horses/components/HorseMilestonesCard";
import { computeMilestones } from "@/horses/milestones";
import { useHorses } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { useThemeColors } from "@/theme/ThemeProvider";
import { prefersReducedMotion } from "@/lib/motion";
import { hapticSuccess } from "@/lib/haptics";
import { recordPositiveMoment } from "@/lib/reviewPrompt";
import { DOWNLOAD_URL } from "@/lib/links";
import { track } from "@/lib/analytics";
import { referralCodeForShare } from "@/lib/referral";
import { appendReferral } from "@/rides/shareCardLogic";
import { t } from "@/i18n";

/**
 * « Nouveau badge » en grand (audit du 2026-11-29) : le badge obtenu grâce à
 * une séance cochée, avec son dessin, ouvert par le bandeau de la séance
 * faite (cf. sessions/useSessionDonePrompt.tsx). Le pic de l'expérience :
 * on s'en souvient, et on le partage. Le bandeau reste la trace discrète ;
 * cet écran se ferme d'un geste ou d'un toucher.
 */
export default function BadgeUnlocked() {
  const colors = useThemeColors();
  const { horseId, id } = useLocalSearchParams<{ horseId?: string; id?: string }>();
  const { horses } = useHorses();
  const { sessions } = useSessions();
  const { appointments, journal } = useAgenda();
  const programBlocks = useProgramBlocks();
  const horse = horses.find((h) => h.id === horseId);
  const milestone = useMemo(
    () => (horseId ? computeMilestones({ horseId, sessions, appointments, journal, programBlocks }).find((m) => m.id === id && m.unlocked) : undefined),
    [horseId, id, sessions, appointments, journal, programBlocks]
  );

  const reduced = prefersReducedMotion();
  const [scale] = useState(() => new Animated.Value(reduced ? 1 : 0.3));
  const [rotate] = useState(() => new Animated.Value(reduced ? 0 : -1));

  useEffect(() => {
    if (!milestone) return;
    hapticSuccess();
    track("milestone_screen_viewed", { milestone: milestone.id });
    recordPositiveMoment("badge_unlocked");
    if (reduced) return;
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 10, bounciness: 14 }),
      Animated.spring(rotate, { toValue: 0, useNativeDriver: true, speed: 8, bounciness: 10 }),
    ]).start();
    // Une fois, à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [milestone?.id]);

  // Lien périmé (badge retiré en décochant la séance) : rien à célébrer.
  if (!milestone) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-4 bg-background p-6">
        <Text className="text-center text-subhead text-muted">{t("Ce badge n'est plus disponible.")}</Text>
        <PrimaryButton label={t("Fermer")} onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  async function share() {
    if (!milestone) return;
    const code = await referralCodeForShare();
    track("milestone_shared", { milestone: milestone.title, with_code: !!code });
    recordPositiveMoment("recap_shared");
    const message = t("{horseName} et moi : {v} {emoji}\nSuivi sur Horsetrack{v2}", {
      horseName: horse?.name ?? "",
      v: milestone.title.toLowerCase(),
      emoji: milestone.emoji,
      v2: DOWNLOAD_URL ? ` — ${DOWNLOAD_URL}` : "",
    });
    Share.share({ message: appendReferral(message, code) }).catch(() => {});
  }

  const spin = rotate.interpolate({ inputRange: [-1, 0], outputRange: ["-25deg", "0deg"] });

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row justify-end p-4">
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("Fermer")}>
          <MaterialCommunityIcons name="close" size={24} color={colors.textMuted} accessibilityElementsHidden />
        </TouchableOpacity>
      </View>
      <View className="flex-1 items-center justify-center gap-6 px-8" accessibilityLiveRegion="polite">
        <Animated.View style={{ transform: [{ scale }, { rotate: spin }] }}>
          <BadgeMedal milestone={milestone} size={160} />
        </Animated.View>
        <View className="items-center gap-2">
          <Text className="text-footnote font-bold uppercase tracking-wide text-link">{t("Nouveau badge")}</Text>
          <Text className="text-center text-title1 font-display text-text" accessibilityRole="header">
            {milestone.title}
          </Text>
          {horse ? <Text className="text-center text-subhead text-muted">{t("Avec {name}", { name: horse.name })}</Text> : null}
        </View>
      </View>
      <View className="gap-3 p-6">
        <PrimaryButton label={t("Partager")} onPress={share} />
        <TouchableOpacity onPress={() => router.back()} className="items-center py-3" accessibilityRole="button">
          <Text className="text-subhead font-semibold text-link">{t("Continuer")}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
