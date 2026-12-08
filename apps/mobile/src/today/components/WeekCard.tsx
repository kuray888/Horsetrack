import { useEffect, useMemo, useState } from "react";
import { PopOnFill } from "@/components/motion";
import { ActionSheetIOS, Platform, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { IconChip } from "@/components/IconChip";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import type { Horse } from "@/horses/store";
import type { Appointment, JournalEntry } from "@/agenda/store";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { useHorseRights } from "@/horses/useHorseRights";
import { seasonRosette } from "@/progress/seasonRosette";
import { FlotIcon } from "@/progress/components/FlotTrack";
import { rosetteProgressLine } from "@/progress/rosetteText";
import { useReceivedBravo, type ReceivedBravoView } from "@/community/useReceivedBravo";
import { WeekHorsePortrait } from "@/today/components/WeekHorsePortrait";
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
 * « La semaine de {cheval} » (1.4.0, pour tout le monde) : la photo
 * du cheval (le dessin de sa robe sans photo), son humeur de la semaine et
 * 3 besoins concrets, chacun avec son bouton quand il est vide. Pas de
 * pourcentage ; rien ne baisse avant dimanche soir (cf. today/weekNeeds.ts).
 * Le cheval y est la mascotte (WeekHorsePortrait) : il réagit à chaque
 * besoin rempli. En pied, la série et la rosette de la saison (le défi du
 * mois, qui faisait doublon avec elle, est retiré le 04/12) ; le dernier
 * bravo de l'équipe s'affiche sous le titre.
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
  const rosette = useMemo(() => seasonRosette({ horseId: horse.id, sessions, appointments, journal, now }), [horse.id, sessions, appointments, journal, now]);
  const bravo = useReceivedBravo(horse);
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
  const rosetteLine = t("Flot : {line}", { line: rosetteProgressLine(rosette.ribbons.length, rosette.tier, rosette.nextTierAt) });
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
      <View className="flex-row items-center gap-4" accessible accessibilityLabel={`${title}. ${mood}. ${streakText}`}>
        <WeekHorsePortrait
          horse={horse}
          mood={result.mood}
          filledCount={result.filledCount}
          size={PHOTO}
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
          {/* La série, le chiffre qui monte (décision du 2026-12-08) : en
              grand, à côté du cheval ; jamais de « série perdue ». */}
          <View className="flex-row items-center gap-1">
            <MaterialCommunityIcons name="fire" size={18} color={streak > 0 ? colors.accent : colors.textMuted} />
            {streak > 0 ? (
              <>
                <Text className="font-display text-title3 text-text">{streak}</Text>
                <Text className="text-footnote text-muted">{streak === 1 ? t("semaine de suite") : t("semaines de suite")}</Text>
              </>
            ) : (
              <Text className="text-footnote text-muted">{t("Ta série commence cette semaine")}</Text>
            )}
            {jokers > 0 ? <MaterialCommunityIcons name="horseshoe" size={16} color={colors.primary} accessibilityElementsHidden /> : null}
          </View>
        </View>
      </View>

      {bravo ? <BravoLine bravo={bravo} /> : null}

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
        onPress={() => router.push(`/horse/${horse.id}`)}
        className="flex-row items-center gap-2 border-t border-border pt-3"
        accessibilityRole="button"
        accessibilityLabel={`${jokers > 0 ? t("{title}, {n} fer(s) porte-bonheur", { title: streakText, n: jokers }) : streakText}. ${rosetteLine}`}
        accessibilityHint={t("Ouvre la fiche du cheval")}
      >
        {/* Le flot visé (ou gagné), au métal de son palier. */}
        <FlotIcon tier={Math.min(rosette.tier + (rosette.nextTierAt === null ? 0 : 1), 3)} reached={rosette.nextTierAt === null} size={18} />
        <Text className="flex-1 text-footnote font-semibold text-text" numberOfLines={1}>
          {rosetteLine}
        </Text>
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
        <PopOnFill on={line.filled}>
          <MaterialCommunityIcons name="check-circle" size={28} color={colors.success} accessibilityElementsHidden />
        </PopOnFill>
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

/** Dernier bravo reçu de l'équipe (cf. community/useReceivedBravo.ts),
 * montré une fois : le toucher ouvre le fil de la séance ou du souvenir. */
function BravoLine({ bravo }: { bravo: ReceivedBravoView }) {
  const colors = useThemeColors();
  const what = bravo.targetType === "journal" ? t("ton souvenir") : t("ta séance");
  const text =
    bravo.others > 0
      ? t("{name} et {n} autre{s} t'ont dit bravo pour {what}", { name: bravo.name, n: bravo.others, s: bravo.others > 1 ? "s" : "", what })
      : t("{name} t'a dit bravo pour {what}", { name: bravo.name, what });
  return (
    <TouchableOpacity
      onPress={() => {
        hapticTap();
        track("bravo_received_opened", { target: bravo.targetType });
        bravo.dismiss();
        router.push({ pathname: "/comments", params: { horseId: bravo.horseId, targetType: bravo.targetType, targetId: bravo.targetId } });
      }}
      accessibilityRole="button"
      accessibilityHint={t("Ouvre le fil")}
      className="flex-row items-center gap-2 rounded-field bg-highlight px-3 py-2"
    >
      <MaterialCommunityIcons name="hand-clap" size={20} color={colors.accent} accessibilityElementsHidden />
      <Text className="flex-1 text-footnote font-semibold text-text" numberOfLines={2}>
        {text}
      </Text>
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} accessibilityElementsHidden />
    </TouchableOpacity>
  );
}
