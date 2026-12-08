import { useRef, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { PopOnFill } from "@/components/motion";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { formatDate, isSameDate } from "@/lib/dateFormat";
import { hapticSelection, hapticSuccess } from "@/lib/haptics";
import { animateNextLayout, prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import { horsesLabel, isOverdue, type Todo } from "@/todos/todosModel";
import { setTodoDone } from "@/todos/todosStore";

/** « Aujourd'hui », « Demain », « Hier » ou la date. */
export function dueLabel(date: Date, now: Date): string {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (isSameDate(date, now)) return t("Aujourd'hui");
  if (isSameDate(date, tomorrow)) return t("Demain");
  if (isSameDate(date, yesterday)) return t("Hier");
  return formatDate(date);
}

/**
 * Une tâche : la case se coche d'un toucher, le reste de la ligne ouvre la
 * tâche. `showHorses` : faux dans la fiche d'un cheval quand la tâche ne vise
 * que lui (le nom serait redondant).
 */
export function TodoRow({
  todo,
  horses,
  now,
  showHorses = true,
  onLongPress,
  onPressOut,
}: {
  todo: Todo;
  horses: { id: string; name: string }[];
  now: Date;
  showHorses?: boolean;
  /** Appui long : soulever la tâche pour la déplacer (cf. DraggableTodoList). */
  onLongPress?: () => void;
  onPressOut?: () => void;
}) {
  const colors = useThemeColors();
  const done = !!todo.doneAt;
  // Cocher une tâche ouverte : la coche saute, la ligne glisse vers la
  // droite en s'effaçant, puis la tâche quitte la liste et les autres se
  // resserrent (animateNextLayout). L'enregistrement part quoi qu'il arrive.
  const [completing, setCompleting] = useState(false);
  const leaving = useRef(false);
  const slide = useSharedValue(0);
  const rowStyle = useAnimatedStyle(() => ({
    opacity: 1 - slide.value,
    transform: [{ translateX: slide.value * 56 }],
  }));
  // Une fois cochée, la tâche passe dans la liste des faites (autre ligne) :
  // celle-ci est démontée, rien à remettre à zéro.
  const checked = done || completing;
  const overdue = isOverdue(todo, now);
  const who = showHorses ? horsesLabel(todo.horseIds, horses, { and: t("et"), all: t("Tous tes chevaux") }) : null;
  const when = todo.dueDate ? dueLabel(todo.dueDate, now) : null;

  function toggle() {
    if (leaving.current) return;
    if (done) {
      hapticSelection();
      animateNextLayout();
      setTodoDone(todo.id, false);
      return;
    }
    hapticSuccess();
    track("todo_completed", { horses: todo.horseIds.length });
    if (prefersReducedMotion()) {
      animateNextLayout();
      setTodoDone(todo.id, true);
      return;
    }
    leaving.current = true;
    setCompleting(true);
    slide.set(withDelay(200, withTiming(1, { duration: 240, easing: Easing.in(Easing.cubic) })));
    setTimeout(() => {
      animateNextLayout();
      setTodoDone(todo.id, true);
    }, 460);
  }

  return (
    <Animated.View className="flex-row items-center gap-3" style={rowStyle}>
      <TouchableOpacity
        onPress={toggle}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={todo.title}
        className="h-11 w-11 items-center justify-center"
      >
        {/* Charte Indigo Lin : cercle vide, puis plein indigo une fois fait. */}
        <PopOnFill on={checked}>
          <View
            className={`h-6 w-6 items-center justify-center rounded-full border-2 ${
              checked ? "border-primary bg-primary" : "border-border"
            }`}
          >
            {checked ? <MaterialCommunityIcons name="check" size={16} color={colors.textOnPrimary} /> : null}
          </View>
        </PopOnFill>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => router.push({ pathname: "/todo-modal", params: { id: todo.id } })}
        onLongPress={onLongPress}
        onPressOut={onPressOut}
        delayLongPress={300}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityHint={t("Modifier la tâche")}
        className="flex-1 gap-1 py-2"
      >
        <Text className={`text-body ${checked ? "text-muted line-through" : "text-text"}`} numberOfLines={2}>
          {todo.title}
        </Text>
        {who || when ? (
          <Text className="text-footnote text-muted" numberOfLines={1}>
            {who}
            {who && when ? " · " : null}
            {when ? (
              <Text className={overdue ? "font-semibold text-danger" : undefined}>
                {overdue ? t("En retard : {date}", { date: when }) : when}
              </Text>
            ) : null}
          </Text>
        ) : null}
      </TouchableOpacity>
    </Animated.View>
  );
}
