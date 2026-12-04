import { useEffect, useMemo, useState } from "react";
import { ActionSheetIOS, Platform, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { Image } from "@/components/AppImage";
import { IconChip } from "@/components/IconChip";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import type { Horse } from "@/horses/store";
import type { Appointment, JournalEntry } from "@/agenda/store";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { neoArt } from "@/horses/livingArt";
import { neoCoatArt } from "@/horses/livingHorse";
import { useHorseRights } from "@/horses/useHorseRights";
import { monthChallenge } from "@/progress/monthChallenge";
import { challengeLine } from "@/progress/challengeText";
import { useWeekNeeds } from "@/today/useWeekNeeds";
import { weekMoodLine, weekNeedLines, type WeekNeedLine } from "@/today/weekNeedsText";
import { MAX_WEEKLY_TARGET, MIN_WEEKLY_TARGET, type WeekNeed } from "@/today/weekNeeds";
import { setWeeklyTarget } from "@/today/weekNeedsStore";
import { animateNextLayout } from "@/lib/motion";
import { hapticSelection, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const PHOTO = 72;
const CARD_CLASS = "gap-4 rounded-card border border-border bg-surface p-4 shadow-card";

const NEED_ICON: Record<WeekNeed, keyof typeof MaterialCommunityIcons.glyphMap> = {
  bouger: "horse-variant",
  soigner: "medical-bag",
  moment: "camera-outline",
};

/**
 * « La semaine de {cheval} » (1.4.0, test A/B `home_week_card`) : la photo
 * du cheval (le dessin de sa robe sans photo), son humeur de la semaine et
 * 3 besoins concrets, chacun avec son bouton quand il est vide. Pas de
 * pourcentage ; rien ne baisse avant dimanche soir (cf. today/weekNeeds.ts).
 * Remplace la carte de la série : la série et le défi du mois passent en pied.
 */
export function WeekCard({
  horse,
  sessions,
  appointments,
  journal,
  streak,
  jokers,
  now,
  onAction,
}: {
  horse: Horse;
  sessions: TrainingSession[];
  appointments: Appointment[];
  journal: JournalEntry[];
  streak: number;
  jokers: number;
  now: Date;
  /** Ouvre le formulaire existant (séance, soin, souvenir) de l'Accueil. */
  onAction: (need: WeekNeed) => void;
}) {
  const colors = useThemeColors();
  const { scheme } = useTheme();
  const cat = categoryColorsFor(scheme);
  const rights = useHorseRights();
  const result = useWeekNeeds({ horse, sessions, appointments, journal, now });
  const challenge = useMemo(() => monthChallenge({ horseId: horse.id, sessions, appointments, journal, now }), [horse.id, sessions, appointments, journal, now]);
  const [editingTarget, setEditingTarget] = useState(false);

  // Après la lecture des séances seulement : sinon « filled: 0 » fausserait
  // les chiffres du test A/B.
  const { loading: sessionsLoading } = useSessions();
  const viewedWeek = result && !sessionsLoading ? result.weekKey : null;
  useEffect(() => {
    if (result && viewedWeek) track("week_card_viewed", { filled: result.filledCount, target: result.bouger.target, photo: !!horse.photoUrl });
    // Une fois par semaine affichée et par cheval.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewedWeek, horse.id]);

  // Même racine, mêmes classes que la carte (shadow-card compris) : un
  // élément qui gagne shadow-card fait planter NativeWind (cf. CLAUDE.md).
  if (!result) return <View className={CARD_CLASS} style={{ minHeight: 256 }} accessibilityLabel={t("Un instant…")} />;

  const canAct: Record<WeekNeed, boolean> = {
    bouger: rights.can(horse.id, "manage_sessions") || rights.can(horse.id, "own_sessions"),
    soigner: rights.createAppointment(horse.id, "veto"),
    moment: rights.can(horse.id, "manage_journal") || rights.can(horse.id, "add_journal"),
  };
  const needColor: Record<WeekNeed, string> = { bouger: cat.seance, soigner: cat.soin, moment: cat.journal };
  const lines = weekNeedLines(result);
  const mood = weekMoodLine(result.mood, horse.name, result.filledCount);
  const streakText =
    streak === 0 ? t("Ta série commence cette semaine") : streak === 1 ? t("1 semaine de suite") : t("{n} semaines de suite", { n: streak });
  const target = result.bouger.target;
  // « La semaine de *Floy* » / « *Floy*'s week » : le nom en italique, où
  // que la traduction le place.
  const title = t("La semaine de {name}", { name: horse.name });
  const at = title.indexOf(horse.name);
  const titleParts = at < 0 ? { before: `${title} `, after: "" } : { before: title.slice(0, at), after: title.slice(at + horse.name.length) };

  function changeTarget(next: number) {
    const v = Math.min(MAX_WEEKLY_TARGET, Math.max(MIN_WEEKLY_TARGET, next));
    if (v === target) return;
    hapticSelection();
    setWeeklyTarget(horse.id, v);
    track("week_target_changed", { target: v });
  }

  function openTargetPicker() {
    hapticTap();
    if (Platform.OS === "ios") {
      const options = Array.from({ length: MAX_WEEKLY_TARGET }, (_, i) => (i === 0 ? t("1 jour") : t("{n} jours", { n: i + 1 })));
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: t("Combien de jours de mouvement pour {name} cette semaine ?", { name: horse.name }),
          message: t("Une séance ou un jour de repos compte."),
          options: [...options, t("Annuler")],
          cancelButtonIndex: options.length,
        },
        (i) => {
          if (i < options.length) changeTarget(i + 1);
        }
      );
    } else {
      animateNextLayout();
      setEditingTarget((v) => !v);
    }
  }

  return (
    <View className={CARD_CLASS}>
      <View className="flex-row items-center gap-4" accessible accessibilityLabel={`${title}. ${mood}`}>
        <HorsePortrait
          horse={horse}
          mood={result.mood}
          onAddPhoto={!horse.photoUrl && rights.can(horse.id, "edit_details") ? () => router.push(`/edit-horse-modal?id=${horse.id}`) : undefined}
        />
        <View className="flex-1 gap-1">
          <Text className="text-caption font-bold uppercase tracking-wide text-muted">{t("Cette semaine")}</Text>
          <Text className="font-display text-title3 text-text" numberOfLines={2}>
            {titleParts.before}
            <Text className="font-display-italic text-accent">{horse.name}</Text>
            {titleParts.after}
          </Text>
          <Text className="text-footnote text-muted" numberOfLines={2}>
            {mood}
          </Text>
        </View>
      </View>

      <View className="gap-3">
        {lines.map((line) => (
          <NeedRow
            key={line.need}
            line={line}
            color={needColor[line.need]}
            canAct={canAct[line.need]}
            onAction={() => {
              hapticTap();
              track("week_need_tapped", { need: line.need });
              onAction(line.need);
            }}
            onDetail={line.need === "bouger" ? openTargetPicker : undefined}
          />
        ))}
        {editingTarget ? (
          <View className="flex-row items-center justify-between rounded-field bg-highlight px-4 py-2">
            <Text className="text-footnote text-text">{t("Jours de mouvement visés")}</Text>
            <View
              className="flex-row items-center gap-3"
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={t("Jours de mouvement visés")}
              accessibilityValue={{ text: target === 1 ? t("1 jour") : t("{n} jours", { n: target }) }}
              accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
              onAccessibilityAction={(e) => changeTarget(target + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
            >
              <TouchableOpacity onPress={() => changeTarget(target - 1)} hitSlop={12} disabled={target <= MIN_WEEKLY_TARGET}>
                <MaterialCommunityIcons name="minus-circle-outline" size={24} color={target <= MIN_WEEKLY_TARGET ? colors.textMuted : colors.primary} />
              </TouchableOpacity>
              <Text className="font-display text-body text-text">{target}</Text>
              <TouchableOpacity onPress={() => changeTarget(target + 1)} hitSlop={12} disabled={target >= MAX_WEEKLY_TARGET}>
                <MaterialCommunityIcons name="plus-circle-outline" size={24} color={target >= MAX_WEEKLY_TARGET ? colors.textMuted : colors.primary} />
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => router.push(`/horse/${horse.id}/progression`)}
        className="flex-row items-center gap-2 border-t border-border pt-3"
        accessibilityRole="button"
        accessibilityLabel={`${jokers > 0 ? t("{title}, {n} fer(s) porte-bonheur", { title: streakText, n: jokers }) : streakText}. ${challengeLine(challenge)}`}
        accessibilityHint={t("Ouvre la progression du cheval")}
      >
        <MaterialCommunityIcons name="fire" size={20} color={colors.accent} />
        <View className="flex-1">
          <Text className="text-footnote font-semibold text-text" numberOfLines={1}>
            {streakText}
          </Text>
          <Text className={`text-caption ${challenge.tier > 0 ? "text-success" : "text-muted"}`} numberOfLines={1}>
            {challengeLine(challenge)}
          </Text>
        </View>
        {jokers > 0 ? <MaterialCommunityIcons name="horseshoe" size={20} color={colors.primary} accessibilityElementsHidden /> : null}
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} accessibilityElementsHidden />
      </TouchableOpacity>
    </View>
  );
}

function NeedRow({
  line,
  color,
  canAct,
  onAction,
  onDetail,
}: {
  line: WeekNeedLine;
  color: string;
  canAct: boolean;
  onAction: () => void;
  onDetail?: () => void;
}) {
  const colors = useThemeColors();
  const state = line.filled ? t("fait") : t("à faire");
  const detail = (
    <Text className={`text-footnote ${onDetail ? "text-link" : "text-muted"}`} numberOfLines={2}>
      {line.detail}
      {onDetail ? " ›" : ""}
    </Text>
  );
  return (
    <View className="flex-row items-center gap-3">
      <IconChip name={NEED_ICON[line.need]} color={color} size={40} />
      <View className="flex-1" accessible={!onDetail} accessibilityLabel={`${line.title}, ${state}. ${line.detail}`}>
        <Text className="text-subhead font-semibold text-text">{line.title}</Text>
        {onDetail ? (
          <TouchableOpacity
            onPress={onDetail}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${line.title}, ${state}. ${line.detail}`}
            accessibilityHint={t("Change le nombre de jours visés")}
          >
            {detail}
          </TouchableOpacity>
        ) : (
          detail
        )}
      </View>
      {line.filled ? (
        <MaterialCommunityIcons name="check-circle" size={28} color={colors.success} accessibilityElementsHidden />
      ) : line.action && canAct ? (
        <TouchableOpacity
          onPress={onAction}
          hitSlop={8}
          className="min-h-11 items-center justify-center rounded-full bg-primary px-4"
          accessibilityRole="button"
          accessibilityLabel={`${line.action} : ${line.title}`}
        >
          <Text className="text-footnote font-semibold text-on-primary">{line.action}</Text>
        </TouchableOpacity>
      ) : (
        <MaterialCommunityIcons name="circle-outline" size={28} color={colors.border} accessibilityElementsHidden />
      )}
    </View>
  );
}

/** Photo du cheval ; sans photo, le dessin de sa robe. L'anneau suit
 * l'humeur : discret au calme, en accent quand il est content, et une
 * étoile quand la semaine est complète. */
function HorsePortrait({
  horse,
  mood,
  onAddPhoto,
}: {
  horse: Horse;
  mood: "calme" | "content" | "rayonnant";
  /** Sans photo (propriétaire) : le portrait propose d'en ajouter une. */
  onAddPhoto?: () => void;
}) {
  const colors = useThemeColors();
  const drawing = horse.photoUrl ? null : neoArt(mood, neoCoatArt(horse.coat));
  const ring = mood === "calme" ? colors.border : colors.accent;
  const Wrapper = onAddPhoto ? TouchableOpacity : View;
  return (
    <Wrapper
      {...(onAddPhoto
        ? {
            onPress: () => {
              hapticTap();
              onAddPhoto();
            },
            accessibilityRole: "button" as const,
            accessibilityLabel: t("Ajoute une photo de {horseName}", { horseName: horse.name }),
          }
        : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const })}
    >
      <View
        className="items-center justify-center rounded-full"
        style={{ width: PHOTO + 8, height: PHOTO + 8, borderWidth: 3, borderColor: ring }}
      >
        {horse.photoUrl ? (
          <Image source={{ uri: horse.photoUrl }} style={{ width: PHOTO, height: PHOTO, borderRadius: PHOTO / 2 }} contentFit="cover" />
        ) : drawing ? (
          <Image source={drawing.art} style={{ width: PHOTO, height: PHOTO, borderRadius: PHOTO / 2 }} contentFit="cover" />
        ) : (
          <View className="items-center justify-center rounded-full bg-highlight" style={{ width: PHOTO, height: PHOTO }}>
            <MaterialCommunityIcons name="horse-variant" size={28} color={colors.primary} />
          </View>
        )}
      </View>
      {mood === "rayonnant" ? (
        <View className="absolute -right-1 -top-1 h-7 w-7 items-center justify-center rounded-full bg-accent">
          <MaterialCommunityIcons name="star-four-points" size={16} color={colors.textOnPrimary} />
        </View>
      ) : null}
      {onAddPhoto ? (
        <View className="absolute -bottom-1 -right-1 h-7 w-7 items-center justify-center rounded-full border-2 border-surface bg-primary">
          <MaterialCommunityIcons name="camera-plus-outline" size={16} color={colors.textOnPrimary} />
        </View>
      ) : null}
    </Wrapper>
  );
}
