import { useEffect, useMemo, useState } from "react";
import { Share, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import * as SecureStore from "expo-secure-store";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { FadeInView } from "@/components/FadeInView";
import { useThemeColors } from "@/theme/ThemeProvider";
import { track } from "@/lib/analytics";
import { hapticTap } from "@/lib/haptics";
import { DOWNLOAD_URL } from "@/lib/links";
import { recordPositiveMoment } from "@/lib/reviewPrompt";
import {
  monthName,
  previousMonthRecap,
  recapLines,
  recapShareText,
  shouldShowMonthlyRecap,
} from "@/lib/progress";
import { referralCodeForShare } from "@/lib/referral";
import { appendReferral } from "@/rides/shareCardLogic";
import { t } from "@/i18n";
import { useEngagementSlot } from "@/today/EngagementSlot";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Lit/écrit un drapeau de fermeture — `undefined` tant que la lecture n'a
 * pas répondu, pour ne jamais faire clignoter une carte déjà fermée. */
function useDismissed(key: string): [boolean | undefined, () => void] {
  const [dismissed, setDismissed] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    SecureStore.getItemAsync(key)
      .then((v) => !cancelled && setDismissed(v === "1"))
      .catch(() => !cancelled && setDismissed(false));
    return () => {
      cancelled = true;
    };
  }, [key]);
  return [
    dismissed,
    () => {
      setDismissed(true);
      SecureStore.setItemAsync(key, "1").catch(() => {});
    },
  ];
}

// --- Premiers pas -----------------------------------------------------------

/**
 * Carte « Premiers pas » de l'Accueil : trois actions qui font découvrir ce
 * que l'app apporte dès le premier jour (photo du cheval, première séance,
 * premier rendez-vous santé). Chaque étape se coche d'elle-même quand elle
 * est faite ; la carte disparaît une fois tout fait, ou si on la ferme.
 *
 * La première ligne, « {cheval} est dans ton écurie », est toujours cochée : le cheval
 * existe déjà quand la carte s'affiche. Une liste déjà entamée (1/4, 2/4)
 * se termine plus volontiers qu'une liste à zéro. Les événements
 * analytiques comptent toujours les trois actions seules, pour rester
 * comparables avec les versions précédentes.
 */
export function FirstStepsCard({
  horseName,
  hasPhoto,
  hasSession,
  hasHealthAppointment,
  onAddPhoto,
  onPlanSession,
  onAddHealthAppointment,
}: {
  horseName: string;
  hasPhoto: boolean;
  hasSession: boolean;
  hasHealthAppointment: boolean;
  onAddPhoto: () => void;
  onPlanSession: () => void;
  onAddHealthAppointment: () => void;
}) {
  const colors = useThemeColors();
  const [dismissed, dismiss] = useDismissed("first_steps_dismissed_v1");

  const steps: { key: string; done: boolean; icon: IconName; label: string; onPress: () => void }[] = [
    { key: "horse", done: true, icon: "horse-variant", label: t("{horseName} est dans ton écurie", { horseName }), onPress: () => {} },
    { key: "photo", done: hasPhoto, icon: "camera-outline", label: t("Ajoute une photo de {horseName}", { horseName: horseName }), onPress: onAddPhoto },
    { key: "session", done: hasSession, icon: "horse-variant", label: t("Planifie ta première séance"), onPress: onPlanSession },
    {
      key: "health",
      done: hasHealthAppointment,
      icon: "needle",
      label: t("Note le prochain véto, maréchal ou vaccin"),
      onPress: onAddHealthAppointment,
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  /** Actions faites, sans la ligne du cheval (toujours cochée). */
  const actionsDone = doneCount - 1;
  // Une seule carte d'engagement à la fois sur l'Accueil (cf. engagementSlotLogic.ts).
  const shown = useEngagementSlot("first_steps", dismissed === false && doneCount < steps.length);
  if (!shown) return null;

  return (
    <FadeInView delay={57}>
      <View className="gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
        <View className="flex-row items-center gap-2">
          <Text className="flex-1 text-subhead font-bold uppercase tracking-wide text-link">
            {t("Premiers pas · ")}{doneCount}/{steps.length}
          </Text>
          <TouchableOpacity
            onPress={() => {
              track("first_steps_dismissed", { done: actionsDone });
              dismiss();
            }}
            hitSlop={12}
            accessibilityLabel={t("Masquer les premiers pas")}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name="close" size={20} color={colors.textMuted} accessibilityElementsHidden />
          </TouchableOpacity>
        </View>
        {steps.map((step) => (
          <TouchableOpacity
            key={step.key}
            disabled={step.done}
            onPress={() => {
              hapticTap();
              track("first_steps_action", { step: step.key });
              step.onPress();
            }}
            activeOpacity={0.8}
            className="flex-row items-center gap-3"
            accessibilityRole="button"
            accessibilityState={{ checked: step.done }}
          >
            <View
              className={`h-8 w-8 items-center justify-center rounded-full ${step.done ? "bg-success/15" : "bg-highlight"}`}
            >
              <MaterialCommunityIcons
                name={step.done ? "check" : step.icon}
                size={16}
                color={step.done ? colors.success : colors.primary}
              />
            </View>
            <Text className={`flex-1 text-subhead ${step.done ? "text-muted line-through" : "font-semibold text-text"}`}>
              {step.label}
            </Text>
            {!step.done ? <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} /> : null}
          </TouchableOpacity>
        ))}
      </View>
    </FadeInView>
  );
}

// --- Bilan du mois ----------------------------------------------------------

type SessionLike = { horseId: string | null; date: Date; completed: boolean; durationMinutes: number | null };
type AppointmentLike = { horseId: string | null; date: Date; type: string };

/**
 * « Septembre avec Tornado » : bilan du mois écoulé, affiché la première
 * semaine du mois suivant, partageable (texte + lien de téléchargement).
 * Célèbre la régularité, et chaque partage fait connaître l'app.
 */
export function MonthlyRecapCard({
  horseId,
  horseName,
  sessions,
  appointments,
}: {
  horseId: string;
  horseName: string;
  sessions: SessionLike[];
  appointments: AppointmentLike[];
}) {
  const colors = useThemeColors();
  const recap = useMemo(() => previousMonthRecap(sessions, appointments, horseId), [sessions, appointments, horseId]);
  const [dismissed, dismiss] = useDismissed(`monthly_recap_${recap.year}_${recap.month}_${horseId}`);

  const shown = useEngagementSlot("monthly_recap", dismissed === false && shouldShowMonthlyRecap(recap));
  if (!shown) return null;

  async function share() {
    const code = await referralCodeForShare();
    track("monthly_recap_shared", { sessions: recap.sessionsDone, with_code: !!code });
    try {
      const result = await Share.share({ message: appendReferral(recapShareText(recap, horseName, DOWNLOAD_URL), code) });
      if (result.action === Share.sharedAction) recordPositiveMoment("recap_shared");
    } catch {
      // partage annulé ou indisponible : rien à signaler
    }
  }

  return (
    <FadeInView delay={57}>
      <View className="gap-3 rounded-card bg-primary p-5">
        <View className="flex-row items-start gap-2">
          <View className="flex-1 gap-0.5">
            <Text className="text-footnote font-bold uppercase tracking-wide text-on-primary/80">{t("Ton bilan du mois")}</Text>
            <Text className="text-xl font-display text-on-primary">
              {monthName(recap.month)} {t(" avec ")}{horseName}
            </Text>
          </View>
          <TouchableOpacity onPress={dismiss} hitSlop={12} accessibilityLabel={t("Masquer le bilan")} accessibilityRole="button">
            <MaterialCommunityIcons name="close" size={20} color={colors.textOnPrimary} accessibilityElementsHidden />
          </TouchableOpacity>
        </View>
        <View className="gap-1">
          {recapLines(recap).map((line) => (
            <Text key={line} className="text-subhead text-on-primary">
              • {line}
            </Text>
          ))}
        </View>
        <TouchableOpacity accessibilityRole="button"
          onPress={share}
          activeOpacity={0.85}
          className="flex-row items-center gap-2 self-start rounded-full bg-on-primary/15 px-4 py-2"
        >
          <MaterialCommunityIcons name="share-variant-outline" size={16} color={colors.textOnPrimary} />
          <Text className="text-subhead font-bold text-on-primary">{t("Partager")}</Text>
        </TouchableOpacity>
      </View>
    </FadeInView>
  );
}

