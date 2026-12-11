import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { ArenaFigure } from "@/components/ArenaFigure";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { animateNextLayout } from "@/lib/motion";
import { hapticSelection } from "@/lib/haptics";
import { instructionPoints, type GuidedStep } from "@/coach/guided";
import type { SessionStepPhase } from "@/lib/sessionContent";
import { t } from "@/i18n";

export const PHASE_LABEL = (): Record<SessionStepPhase, string> => ({
  ECHAUFFEMENT: t("Échauffement"),
  CORPS_DE_SEANCE: t("Corps de séance"),
  RETOUR_AU_CALME: t("Retour au calme"),
});

/** « 10 min », ou « environ 10 min » quand la durée est devinée. */
export function stepDuration(step: Pick<GuidedStep, "seconds" | "estimated">): string {
  const minutes = Math.round(step.seconds / 60);
  return step.estimated ? t("environ {minutes} min", { minutes }) : t("{minutes} min", { minutes });
}

/** Les consignes d'un exercice en points courts, et son tracé s'il en a un. */
export function StepDetail({ step }: { step: GuidedStep }) {
  const points = instructionPoints(step.description);
  return (
    <View className="gap-3">
      {step.figure ? <ArenaFigure key={step.id} figure={step.figure} compact /> : null}
      <View className="gap-2">
        {points.map((point, i) => (
          <View key={i} className="flex-row items-start gap-3">
            {/* Un seul point : pas de numéro. */}
            {points.length > 1 ? <Text className="w-5 text-subhead font-bold text-link">{i + 1}</Text> : null}
            <Text className="flex-1 text-body leading-6 text-text">{point}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * La séance en liste (coach/guided.ts) : un rang par exercice, regroupés par
 * phase, avec sa durée. Toucher un exercice déplie ses consignes et son tracé.
 * Avant de commencer (aperçu) et pendant (`onSelect` : sauter à un exercice).
 */
export function GuidedStepList({ steps, current = -1, onSelect }: { steps: readonly GuidedStep[]; current?: number; onSelect?: (index: number) => void }) {
  const colors = useThemeColors();
  const [open, setOpen] = useState<number | null>(null);
  const labels = PHASE_LABEL();
  return (
    <View className="gap-3">
      {steps.map((step, i) => {
        const isOpen = open === i;
        const newPhase = i === 0 || steps[i - 1].phase !== step.phase;
        const done = current >= 0 && i < current;
        return (
          <View key={step.id + i} className="gap-3">
            {newPhase ? (
              <Text className="mt-1 text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
                {labels[step.phase]}
              </Text>
            ) : null}
            <View
              className="gap-3 rounded-card border bg-surface p-4"
              style={{ borderColor: i === current ? colors.primary : colors.border }}
            >
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                accessibilityLabel={`${i + 1}. ${step.title}, ${stepDuration(step)}`}
                onPress={() => {
                  hapticSelection();
                  animateNextLayout();
                  setOpen(isOpen ? null : i);
                }}
                className="flex-row items-center gap-3"
              >
                <View className={`h-8 w-8 items-center justify-center rounded-full ${i === current ? "bg-primary" : "bg-highlight"}`}>
                  {done ? (
                    <MaterialCommunityIcons name="check" size={16} color={colors.success} />
                  ) : (
                    <Text className={`text-footnote font-bold ${i === current ? "text-on-primary" : "text-text"}`}>{i + 1}</Text>
                  )}
                </View>
                <View className="flex-1 gap-1">
                  <Text className="text-subhead font-semibold text-text">{step.title}</Text>
                  <Text className="text-footnote text-muted">{stepDuration(step)}</Text>
                </View>
                <MaterialCommunityIcons name={isOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.textMuted} />
              </TouchableOpacity>
              {isOpen ? (
                <View className="gap-3">
                  <StepDetail step={step} />
                  {onSelect ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => onSelect(i)}
                      className="min-h-11 flex-row items-center justify-center gap-2 rounded-full bg-highlight"
                    >
                      <MaterialCommunityIcons name="play-circle-outline" size={20} color={colors.primary} />
                      <Text className="text-subhead font-semibold text-link">{t("Aller à cet exercice")}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
