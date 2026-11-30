import { useEffect, useState } from "react";
import { Animated, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useHorseTeam } from "@/horses/team";
import { fetchBravos, isHorseShared, myUserId, toggleReaction } from "@/community/api";
import { BRAVO_EMOJI, bravoNames, isMine } from "@/community/bravo";
import type { Reaction, TargetType } from "@/community/model";
import { TEAM_BRAVO_ENABLED } from "@/lib/features";
import { usePressScale } from "@/hooks/usePressScale";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

type Author = { createdByUserId?: string | null; riderUserId?: string | null; doneByUserId?: string | null };

/**
 * « Bravo » d'une séance ou d'un souvenir d'un cheval partagé (carte
 * dépliée, cf. community/bravo.ts). Sur ce qu'on a fait soi-même : seulement
 * qui a dit bravo. En ligne seulement, comme le fil.
 */
export function BravoButton({ horseId, targetType, targetId, author }: { horseId: string | null; targetType: TargetType; targetId: string; author: Author }) {
  const colors = useThemeColors();
  const { horses } = useHorses();
  const horse = horses.find((h) => h.id === horseId) ?? null;
  const team = useHorseTeam(TEAM_BRAVO_ENABLED && horse ? horse.id : null);
  const [me, setMe] = useState<string | null>(null);
  const [bravos, setBravos] = useState<Reaction[] | null>(null);
  const [busy, setBusy] = useState(false);
  const { scale, onPressIn, onPressOut } = usePressScale();

  useEffect(() => {
    if (!TEAM_BRAVO_ENABLED || !horse) return;
    let cancelled = false;
    void (async () => {
      const [id, shared] = await Promise.all([myUserId(), isHorseShared(horse.id, horse.sharedRole)]);
      if (cancelled || !id || !shared) return;
      const list = await fetchBravos(horse.id, targetType, targetId);
      if (cancelled || !list) return;
      setMe(id);
      setBravos(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [horse, targetType, targetId]);

  if (!TEAM_BRAVO_ENABLED || !horse || !me || !bravos) return null;
  const names = bravoNames(bravos, me, (id) => team.find((m) => m.userId === id)?.name ?? null);
  const fromOthers = names.length > 0 ? t("Bravo de {names}", { names: names.join(", ") }) : null;

  if (isMine(author, me, !horse.sharedRole)) {
    return fromOthers ? (
      <View className="flex-row items-center gap-2">
        <MaterialCommunityIcons name="hand-clap" size={16} color={colors.accent} />
        <Text className="text-footnote font-semibold text-text">{fromOthers}</Text>
      </View>
    ) : null;
  }

  const mine = bravos.find((r) => r.userId === me);
  async function toggle() {
    if (busy || !horse || !me) return;
    setBusy(true);
    if (mine) hapticTap();
    else hapticSuccess();
    const ok = await toggleReaction(horse.id, targetType, targetId, BRAVO_EMOJI, mine);
    if (ok) {
      if (!mine) track("bravo_sent", { target: targetType });
      const list = await fetchBravos(horse.id, targetType, targetId);
      if (list) setBravos(list);
    }
    setBusy(false);
  }

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ selected: !!mine, disabled: busy }}
        accessibilityLabel={mine ? t("Retirer mon bravo") : t("Dire bravo")}
        onPress={() => void toggle()}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        activeOpacity={0.8}
        className={`flex-row items-center justify-center gap-2 rounded-card border p-3 ${mine ? "border-accent bg-accent/10" : "border-border"}`}
      >
        <MaterialCommunityIcons name="hand-clap" size={16} color={colors.accent} />
        <Text className="text-subhead font-semibold text-text">{mine ? t("Bravo envoyé") : t("Bravo")}</Text>
        {fromOthers ? <Text className="text-footnote text-muted" numberOfLines={1}>· {fromOthers}</Text> : null}
      </TouchableOpacity>
    </Animated.View>
  );
}
