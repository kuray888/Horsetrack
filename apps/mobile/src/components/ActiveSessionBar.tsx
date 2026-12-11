import { TouchableOpacity, View } from "react-native";
import { router, useSegments } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/AppText";
import { CircularProgress } from "@/components/CircularProgress";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { toggleGuidedPause, useGuidedRun } from "@/coach/guidedRunner";
import { remainingSeconds } from "@/coach/guidedRunnerLogic";
import { isRidePaused } from "@/rides/recorder";
import { activeSeconds, formatClock, formatDistance, summarizeRide } from "@/rides/rideMath";
import { useNow, useRideDraft } from "@/rides/useRide";
import { ACTIVE_BAR_SPACE, activeSessionBar } from "@/lib/activeSessionBarLogic";
import { hapticTap } from "@/lib/haptics";
import { t } from "@/i18n";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;
/** Hauteur de la barre d'onglets native (pilule flottante) au-dessus de la zone de sécurité. */
const TABS_OFFSET = 72;

/** La barre est-elle affichée ? (`Screen` et la récompense lui laissent la place). */
function useShownBar() {
  const segments = useSegments();
  const guided = useGuidedRun();
  const draft = useRideDraft();
  return { shown: activeSessionBar({ segments, guided, ride: draft ? { ended: draft.endedAt !== null } : null }), guided, draft };
}

/** Place à laisser en bas d'une page (0 sans barre). */
export function useActiveSessionSpace(): number {
  return useShownBar().shown ? ACTIVE_BAR_SPACE : 0;
}

/**
 * Barre « séance en cours » (activeSessionBarLogic.ts) : la séance guidée
 * (étape, compte à rebours, pause) ou la séance en direct (chrono, distance),
 * sur les pages à onglets, au-dessus de la barre d'onglets. Un toucher y
 * ramène ; la pause est un bouton à part (VoiceOver les lit séparément).
 */
export function ActiveSessionBar() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { shown, guided, draft } = useShownBar();
  const rideRunning = !!draft && draft.endedAt === null && !isRidePaused(draft);
  const now = useNow(!!guided?.running || rideRunning);
  if (!shown) return null;

  let icon: "whistle-outline" | "record-circle-outline" | "flag-checkered" = "whistle-outline";
  let overline = "";
  let title = "";
  let time = "";
  let progress = 0;
  let open: () => void = () => {};
  let pause: { paused: boolean; onPress: () => void } | null = null;

  if (shown.kind === "guided" && guided) {
    const step = guided.steps[guided.index];
    const left = remainingSeconds(guided, now);
    overline = guided.done ? t("Séance terminée") : t("Étape {n} sur {total}", { n: guided.index + 1, total: guided.steps.length });
    title = guided.done ? t("Comment c'était ?") : (step?.title ?? "");
    time = guided.done ? "" : clock(left);
    progress = guided.done ? 1 : (guided.index + (guided.total ? 1 - left / guided.total : 0)) / Math.max(1, guided.steps.length);
    open = () => router.push({ pathname: "/guided-session", params: { ids: guided.ids, ...(guided.horseId ? { horseId: guided.horseId } : {}) } });
    if (!guided.done) pause = { paused: !guided.running, onPress: toggleGuidedPause };
  } else if (shown.kind === "ride" && draft) {
    const finished = draft.endedAt !== null;
    icon = finished ? "flag-checkered" : "record-circle-outline";
    overline = finished ? t("Séance terminée, à enregistrer") : isRidePaused(draft) ? t("En pause") : t("Séance en cours");
    time = formatClock(activeSeconds(draft.startedAt, draft.pauses, now));
    title = draft.gps ? formatDistance(summarizeRide(draft.points, draft.pauses, draft.startedAt, now).distanceMeters) : t("Séance en direct");
    progress = finished ? 1 : 0;
    open = () => router.push("/ride");
  }

  return (
    <View pointerEvents="box-none" className="absolute inset-x-0 px-4" style={{ bottom: insets.bottom + TABS_OFFSET }}>
      <View
        className="min-h-16 flex-row items-center gap-2 rounded-full bg-primary p-2"
        style={{ shadowColor: colors.text, shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            hapticTap();
            open();
          }}
          accessibilityRole="button"
          accessibilityLabel={`${overline}. ${title}${time ? `, ${time}` : ""}. ${t("Ouvrir la séance")}`}
          className="flex-1 flex-row items-center gap-3"
          testID="active-session-bar"
        >
          {/* Anneau : la séance avance (fond translucide de la couleur du texte, pas de teinte en dur). */}
          <View className="h-12 w-12 items-center justify-center rounded-full bg-on-primary/20">
            <View className="absolute inset-0">
              <CircularProgress progress={progress} size={48} strokeWidth={4} trackColor="transparent" progressColor={colors.textOnPrimary} />
            </View>
            <MaterialCommunityIcons name={icon} size={20} color={colors.textOnPrimary} />
          </View>
          <View className="flex-1 gap-1">
            <Text className="text-caption font-semibold uppercase tracking-wide text-on-primary/80" numberOfLines={1}>
              {overline}
            </Text>
            <Text className="text-subhead font-semibold text-on-primary" numberOfLines={1}>
              {title}
            </Text>
          </View>
          {time ? (
            <Text className="font-display text-title3 text-on-primary" style={{ fontVariant: ["tabular-nums"] }}>
              {time}
            </Text>
          ) : (
            <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textOnPrimary} />
          )}
        </TouchableOpacity>
        {pause ? (
          <TouchableOpacity
            onPress={() => {
              hapticTap();
              pause?.onPress();
            }}
            accessibilityRole="button"
            accessibilityLabel={pause.paused ? t("Reprendre") : t("Pause")}
            className="h-11 w-11 items-center justify-center rounded-full bg-on-primary/20"
          >
            <MaterialCommunityIcons name={pause.paused ? "play" : "pause"} size={24} color={colors.textOnPrimary} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}
