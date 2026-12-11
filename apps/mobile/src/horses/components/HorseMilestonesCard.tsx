import { useMemo } from "react";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { ProgressFill } from "@/components/motion";
import { ScrollView, Share, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { useThemeColors } from "@/theme/ThemeProvider";
import { computeMilestones, nextMilestone, topTierPerFamily, type BadgeArt, type Milestone, type MilestoneInput } from "@/horses/milestones";
import { Image } from "@/components/AppImage";
import { DOWNLOAD_URL } from "@/lib/links";
import { track } from "@/lib/analytics";
import { referralCodeForShare } from "@/lib/referral";
import { appendReferral } from "@/rides/shareCardLogic";
import { t } from "@/i18n";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { medalColor } from "@/theme/medals";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const CARD = "rounded-card bg-surface p-5 shadow-card";

/** Dessins des badges : une seule couleur, teintés par la palette active. */
const ART: Record<BadgeArt, number> = {
  sessions: require("../../../assets/badges/sessions.png"),
  hours: require("../../../assets/badges/hours.png"),
  streak_4: require("../../../assets/badges/streak_4.png"),
  streak_12: require("../../../assets/badges/streak_12.png"),
  streak_52: require("../../../assets/badges/streak_52.png"),
  competition: require("../../../assets/badges/competition.png"),
  care: require("../../../assets/badges/care.png"),
  photos: require("../../../assets/badges/photos.png"),
  together: require("../../../assets/badges/together.png"),
  rest: require("../../../assets/badges/rest.png"),
};

/** Médaillon d'un badge : anneau au métal de son palier (bronze, argent, or,
 * les mêmes que la rosette de la saison), terracotta pour un secret ; dessin
 * ou icône au centre. */
export function BadgeMedal({ milestone, size = 56 }: { milestone: Milestone; size?: number }) {
  const colors = useThemeColors();
  const inner = Math.round(size * 0.6);
  return (
    <View
      className="items-center justify-center rounded-full bg-highlight"
      style={{ width: size, height: size, borderWidth: Math.max(3, Math.round(size / 16)), borderColor: medalColor(milestone.tier) ?? colors.accent }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {milestone.art ? (
        <Image source={ART[milestone.art]} style={{ width: inner, height: inner }} tintColor={colors.primary} contentFit="contain" />
      ) : (
        <MaterialCommunityIcons name={milestone.icon as IconName} size={size >= 48 ? 28 : 16} color={colors.primary} />
      )}
    </View>
  );
}

/**
 * Badges du couple (cf. horses/milestones.ts) : le prochain à portée, avec sa
 * progression, et ceux déjà obtenus — chacun se partage d'un toucher.
 */
export function HorseMilestonesCard({ horseName, ...input }: MilestoneInput & { horseName: string }) {
  const colors = useThemeColors();
  const programBlocks = useProgramBlocks();
  const milestones = useMemo(
    () => computeMilestones({ ...input, programBlocks }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [input.horseId, input.sessions, input.appointments, input.journal, programBlocks]
  );
  const unlocked = milestones.filter((m) => m.unlocked);
  const next = nextMilestone(milestones);
  const secretsLeft = milestones.filter((m) => m.secret && !m.unlocked).length;

  async function share(title: string, emoji: string) {
    const code = await referralCodeForShare();
    track("milestone_shared", { milestone: title, with_code: !!code });
    const message = t("{horseName} et moi : {v} {emoji}\nSuivi sur Horsetrack{v2}", { horseName: horseName, v: title.toLowerCase(), emoji: emoji, v2: DOWNLOAD_URL ? ` — ${DOWNLOAD_URL}` : "" });
    Share.share({ message: appendReferral(message, code) }).catch(() => {});
  }

  return (
    <View className={`${CARD} gap-4`}>
      <View className="flex-row items-center justify-between">
        <Text className="text-body font-bold text-text" accessibilityRole="header">
          {t("Badges avec ")}{horseName}
        </Text>
        <Text className="text-subhead font-semibold text-muted">
          {unlocked.length}/{milestones.length}
        </Text>
      </View>

      {next ? (
        <View className="gap-2" accessible accessibilityLabel={t("Prochain badge : {title}, {current} sur {target}", { title: next.title, current: next.current, target: next.target })}>
          <View className="flex-row items-center gap-2">
            <MaterialCommunityIcons name={next.icon as IconName} size={20} color={colors.primary} accessibilityElementsHidden />
            <Text className="flex-1 text-subhead font-semibold text-text">{t("Prochain : ")}{next.title}</Text>
            <Text className="text-subhead text-muted">
              {next.current}/{next.target}
            </Text>
          </View>
          <View className="h-2 overflow-hidden rounded-full bg-border">
            <ProgressFill current={next.current} target={next.target} color={colors.primary} />
          </View>
        </View>
      ) : (
        <Text className="text-subhead text-muted">{t("Tous les badges sont obtenus. Chapeau !")}</Text>
      )}

      {unlocked.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5" contentContainerClassName="gap-3 px-5">
          {topTierPerFamily(unlocked).map((m) => (
            <TouchableOpacity
              key={m.id}
              onPress={() => share(m.title, m.emoji)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t("{title}, obtenu. Partager", { title: m.title })}
              className="w-20 items-center gap-2"
            >
              <BadgeMedal milestone={m} />
              <Text className="text-center text-caption font-semibold leading-[13px] text-text" numberOfLines={2}>
                {m.title}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        <Text className="text-subhead text-muted">{t("Coche ta première séance pour obtenir ton premier badge.")}</Text>
      )}

      {secretsLeft > 0 ? (
        <View className="flex-row items-center gap-2">
          <MaterialCommunityIcons name="help-circle-outline" size={16} color={colors.textMuted} accessibilityElementsHidden />
          <Text className="flex-1 text-footnote text-muted">
            {secretsLeft > 1
              ? t("{n} badges secrets à découvrir", { n: secretsLeft })
              : t("1 badge secret à découvrir")}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
