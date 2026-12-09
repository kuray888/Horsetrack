import { useEffect } from "react";
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Text } from "@/components/AppText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { IconChip } from "@/components/IconChip";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import { openFormForQuickAdd } from "@/planning/planningDestination";
import { useHorses } from "@/horses/store";
import { quickAddAllowed, roleOf } from "@/lib/permissions";
import { t } from "@/i18n";
import { hapticSelection } from "@/lib/haptics";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { ACTIVITY_META } from "@/agenda/store";
import { usualSession } from "@/sessions/usualSession";
import { formatDuration } from "@/lib/dateFormat";
import { celebrateSave } from "@/today/saveRewardStore";
import { track } from "@/lib/analytics";
import { prefersReducedMotion } from "@/lib/motion";
import { shouldDismissSheet } from "@/lib/motionLogic";
import { orderByUsage } from "@/components/quickAddOrder";
import { recordQuickAddPick, useQuickAddUsage } from "@/components/quickAddUsageStore";

export type QuickAddOption = "cheval" | "direct" | "seance" | "soin" | "rendezvous" | "concours" | "depense" | "journal" | "tache" | "scan";

/** Proposé en tête seulement depuis l'onglet Chevaux (`withHorse`). */
const HORSE_OPTION: Option = { value: "cheval", label: t("Un cheval"), hint: "", icon: "horse-variant-fast" };

type Option = { value: QuickAddOption; label: string; hint: string; icon: keyof typeof MaterialCommunityIcons.glyphMap };

const LIVE: Option = { value: "direct", label: t("Séance en direct"), hint: t("Chrono et GPS"), icon: "play" };

/** « Enregistrer » : ce qui est déjà fait (grille 2 × 2). */
const RECORD: Option[] = [
  { value: "seance", label: t("Séance"), hint: t("Déjà montée"), icon: "horse-variant" },
  { value: "soin", label: t("Soin"), hint: t("Vaccin, vermifuge…"), icon: "needle" },
  { value: "depense", label: t("Dépense"), hint: t("Pension, foin…"), icon: "wallet-outline" },
  { value: "journal", label: t("Journal"), hint: t("Un souvenir"), icon: "notebook-outline" },
];

/** « Planifier » : ce qui est à venir (3 colonnes). */
const PLAN: Option[] = [
  { value: "rendezvous", label: t("Rendez-vous"), hint: "", icon: "calendar-plus" },
  { value: "concours", label: t("Concours"), hint: "", icon: "trophy-outline" },
  { value: "tache", label: t("Tâche"), hint: "", icon: "checkbox-marked-circle-outline" },
];

/** Feuille d'ajout rapide du Horse Hub (cf. plan Phase 3 §5) — pure
 * présentation, ne sait rien de ce que chaque option déclenche (cf.
 * `onSelect` dans app/horse/[id]/index.tsx, qui route vers les
 * formulaires/écrans déjà existants). */
export function QuickAddSheet({
  visible,
  onClose,
  onSelect,
  withHorse = false,
  withScan = false,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (option: QuickAddOption) => void;
  withHorse?: boolean;
  /** « Scanner un document » (1.4.0) : seulement là où l'écran sait
   * préremplir ses formulaires de soin et de dépense (Accueil). */
  withScan?: boolean;
}) {
  const colors = useThemeColors();
  // Cheval actif partagé : seulement ce que son rôle permet (cf.
  // lib/permissions.ts) — une demi-pension n'ajoute pas de dépense.
  const { selectedHorse } = useHorses();
  const role = roleOf(selectedHorse?.sharedRole, selectedHorse?.sharedFullAccess);
  const allowed = (list: Option[]) => list.filter((opt) => quickAddAllowed(role, opt.value));
  const live = allowed([LIVE])[0];
  // Ce qu'on choisit le plus passe devant, dans chaque section (cf.
  // quickAddOrder.ts : nette avance seulement, ordre figé pour le lancement).
  const usage = useQuickAddUsage();
  const record = orderByUsage(allowed(RECORD), usage, (o) => o.value);
  const plan = orderByUsage(allowed(PLAN), usage, (o) => o.value);
  const horse = withHorse ? allowed([HORSE_OPTION])[0] : undefined;
  const { scheme } = useTheme();
  const cat = categoryColorsFor(scheme);
  const tint: Partial<Record<QuickAddOption, string>> = {
    cheval: colors.primary,
    seance: cat.seance,
    soin: cat.soin,
    depense: colors.primary,
    journal: cat.journal,
    rendezvous: cat.planning,
    concours: colors.accent,
    tache: colors.primary,
  };
  // « Séance faite, comme d'habitude » : 2 touchers depuis l'Accueil (cf.
  // sessions/usualSession.ts). Seulement après une première séance faite.
  const { sessions, addSession } = useSessions();
  const usual =
    visible && selectedHorse && quickAddAllowed(role, "seance") ? usualSession(selectedHorse.id, sessions, new Date()) : null;
  const usualLabel = usual ? usual.customActivityLabel || ACTIVITY_META[usual.activityType as TrainingSession["activityType"]]?.label || "" : "";
  const usualHint = usual ? [usualLabel, usual.durationMinutes ? formatDuration(usual.durationMinutes) : null].filter(Boolean).join(" · ") : "";
  function logUsual() {
    if (!usual || !selectedHorse) return;
    const now = new Date();
    addSession({
      horseId: selectedHorse.id,
      activityType: usual.activityType as TrainingSession["activityType"],
      customActivityLabel: usual.customActivityLabel,
      date: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
      time: "",
      durationMinutes: usual.durationMinutes,
      intensity: usual.intensity as TrainingSession["intensity"],
      notes: "",
      completed: true,
    }, { source: "quick_add" });
    track("session_quick_logged", { activity: usual.activityType });
    recordQuickAddPick("seance");
    onClose();
    celebrateSave("session", selectedHorse.id);
  }
  const pick = (value: QuickAddOption) => {
    hapticSelection();
    recordQuickAddPick(value);
    onSelect(value);
  };
  // Fond en fondu, feuille qui glisse (Reanimated, fil d'interface) : avec
  // animationType="slide", le voile sombre montait avec la feuille, comme un
  // bloc. La feuille se tire vers le bas pour la fermer, comme une feuille
  // iOS, et se referme en glissant (Annuler, toucher le fond).
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);
  const closing = useSharedValue(false);
  useEffect(() => {
    if (!visible) return;
    closing.set(false);
    drag.set(0);
    if (prefersReducedMotion()) {
      progress.set(1);
      return;
    }
    progress.set(0);
    progress.set(withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }));
  }, [visible, progress, drag, closing]);
  function dismiss() {
    if (closing.get()) return;
    closing.set(true);
    if (prefersReducedMotion()) {
      onClose();
      return;
    }
    progress.set(withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) }));
    setTimeout(onClose, 200);
  }
  const pan = Gesture.Pan()
    .activeOffsetY(10)
    .failOffsetX([-20, 20])
    .onUpdate((e) => {
      drag.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (shouldDismissSheet(e.translationY, e.velocityY)) scheduleOnRN(dismiss);
      else drag.set(withSpring(0, { damping: 20, stiffness: 260 }));
    });
  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() * (1 - Math.min(drag.get() / 400, 0.6)) }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * 420 + drag.get() }] }));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={dismiss}>
      {/* Racine des gestes propre à la fenêtre du Modal (iOS). */}
      <GestureHandlerRootView style={{ flex: 1 }}>
      <View className="flex-1 justify-end">
        {/* Fond séparé de la feuille (et non plus parent de celle-ci) : un
            bouton qui en contient d'autres devient UN seul élément pour
            VoiceOver, et les options de la feuille étaient inatteignables. */}
        <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
          <Pressable
            onPress={dismiss}
            accessibilityRole="button"
            accessibilityLabel={t("Fermer")}
            className="flex-1 bg-black/40"
          />
        </Animated.View>
        <GestureDetector gesture={pan}>
        <Animated.View style={sheetStyle} accessibilityViewIsModal>
        <View style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }} className="rounded-t-[30px] bg-surface px-4 pt-3">
          {/* Poignée : la feuille se lit comme une feuille iOS. */}
          <View className="mb-2 h-1 w-10 self-center rounded-full bg-border" accessibilityElementsHidden />
          <Text className="mb-2 text-center text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
            {t("Ajouter")}
          </Text>
          {live ? (
            <TouchableOpacity
              onPress={() => pick(live.value)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`${live.label}, ${live.hint}`}
              className="flex-row items-center gap-3 rounded-card bg-primary p-4"
            >
              <View className="h-11 w-11 items-center justify-center rounded-full"
                style={{ backgroundColor: `${colors.textOnPrimary}33` }}>
                <MaterialCommunityIcons name="play" size={24} color={colors.textOnPrimary} />
              </View>
              <View className="flex-1">
                <Text className="font-display text-title3 text-on-primary">{live.label}</Text>
                <Text className="text-footnote text-on-primary" style={{ opacity: 0.8 }}>{live.hint}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textOnPrimary} />
            </TouchableOpacity>
          ) : null}
          {usual ? (
            <TouchableOpacity
              onPress={logUsual}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={t("Séance faite aujourd'hui, comme d'habitude : {what}", { what: usualHint })}
              testID="quick-add-usual"
              className="mt-2 flex-row items-center gap-3 rounded-card border border-border bg-background p-3"
            >
              <IconChip name="check-circle-outline" color={cat.seance} size={36} />
              <View className="flex-1">
                <Text className="text-subhead font-bold text-text">{t("Séance faite aujourd'hui")}</Text>
                <Text className="text-caption text-muted" numberOfLines={1}>
                  {t("Comme d'habitude : {what}", { what: usualHint })}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}
          {horse ? (
            <TouchableOpacity
              onPress={() => pick(horse.value)}
              activeOpacity={0.8}
              accessibilityRole="button"
              className="mt-2 flex-row items-center gap-3 rounded-card border border-border bg-background p-3"
            >
              <IconChip name={horse.icon} color={tint[horse.value] ?? colors.primary} size={36} />
              <Text className="text-subhead font-bold text-text">{horse.label}</Text>
            </TouchableOpacity>
          ) : null}
          {record.length ? (
            <>
              <Text className="mb-1 mt-3 text-caption font-bold uppercase tracking-wider text-muted">{t("Enregistrer")}</Text>
              <View className="flex-row flex-wrap gap-2">
                {record.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => pick(opt.value)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`${opt.label}, ${opt.hint}`}
                    className="w-[48.5%] flex-row items-center gap-2 rounded-2xl border border-border bg-background p-3"
                  >
                    <IconChip name={opt.icon} color={tint[opt.value] ?? colors.primary} size={36} />
                    <View className="flex-1">
                      <Text className="text-subhead font-bold text-text">{opt.label}</Text>
                      <Text className="text-caption text-muted" numberOfLines={1}>
                        {opt.hint}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}
          {withScan && quickAddAllowed(role, "soin") ? (
            <TouchableOpacity
              onPress={() => pick("scan")}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t("Scanner un document : facture, ordonnance, carnet de vaccins, lu par l'IA")}
              testID="quick-add-scan"
              className="mt-2 flex-row items-center gap-3 rounded-2xl border border-border bg-background p-3"
            >
              <IconChip name="line-scan" color={colors.accent} size={36} />
              <View className="flex-1">
                <Text className="text-subhead font-bold text-text">{t("Scanner un document")}</Text>
                <Text className="text-caption text-muted" numberOfLines={1}>
                  {t("Facture, ordonnance… lu par l'IA")}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}
          {plan.length ? (
            <>
              <Text className="mb-1 mt-3 text-caption font-bold uppercase tracking-wider text-muted">{t("Planifier")}</Text>
              <View className="flex-row gap-2">
                {plan.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => pick(opt.value)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    className="flex-1 items-center gap-1 rounded-2xl border border-border bg-background px-1 py-3"
                  >
                    <IconChip name={opt.icon} color={tint[opt.value] ?? colors.primary} size={36} />
                    <Text className="text-footnote font-bold text-text" numberOfLines={1}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}
          {/* Urgence (1.4.0) : à un toucher du « + », de n'importe quel écran,
              pour tous (gratuite, sans connexion, aucun rôle ne la retire). */}
          <TouchableOpacity
            testID="quick-add-emergency"
            onPress={() => {
              hapticSelection();
              track("emergency_shortcut", { from: "quick_add" });
              onClose();
              router.push("/emergency");
            }}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={t("Urgence : appeler le vétérinaire")}
            className="mt-4 flex-row items-center gap-3 rounded-card border border-danger/30 px-4 py-3"
          >
            <MaterialCommunityIcons name="phone-alert" size={24} color={colors.danger} />
            <Text className="flex-1 text-body font-semibold text-danger">{t("Urgence : appeler le vétérinaire")}</Text>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={dismiss}
            activeOpacity={0.8}
            accessibilityRole="button"
            className="mt-3 min-h-[44px] items-center justify-center rounded-full border border-border bg-surface"
          >
            <Text className="text-body font-semibold text-text">{t("Annuler")}</Text>
          </TouchableOpacity>
        </View>
        </Animated.View>
        </GestureDetector>
      </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/**
 * Choix de la feuille fait depuis un onglet qui n'a pas ce formulaire
 * (Journal, Chevaux) : la séance en direct s'ouvre par-dessus, les autres
 * formulaires dans le Planning, qui les a tous (cf.
 * planning/planningDestination.ts). `ts` rend chaque demande unique : le
 * Planning reste monté entre deux visites.
 *
 * Depuis un onglet seulement : un écran empilé passe par `dismissTo` (cf.
 * horses/horseHubNavigation.test.ts).
 */
export function openQuickAddFromTab(option: QuickAddOption): void {
  if (option === "direct") {
    router.push("/ride");
    return;
  }
  if (option === "cheval") {
    router.push("/add-horse-modal");
    return;
  }
  if (option === "tache") {
    router.push("/todo-modal");
    return;
  }
  const form = openFormForQuickAdd(option);
  // « Séance · Déjà montée » : une séance faite (cf. requestedSessionForm).
  if (form) router.push({ pathname: "/(tabs)/planning", params: { openForm: form, ...(option === "seance" ? { done: "1" } : {}), ts: String(Date.now()) } });
}
