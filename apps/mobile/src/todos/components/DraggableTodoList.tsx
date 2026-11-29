import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Animated, PanResponder, View, type GestureResponderHandlers, type LayoutChangeEvent } from "react-native";
import { SwipeableRow } from "@/components/SwipeableRow";
import { useToast } from "@/components/Toast";
import { useThemeColors } from "@/theme/ThemeProvider";
import { hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { animateNextLayout, prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import type { Todo } from "@/todos/todosModel";
import { deleteTodoUndoable, moveTodo, setTodoDone } from "@/todos/todosStore";
import { TodoRow } from "@/todos/components/TodoRow";

type Layout = { y: number; h: number };

/**
 * Tâches à faire qu'on réordonne au doigt (décision du 2026-11-30) :
 * - appui long sur une tâche : elle se soulève (vibration), on la fait
 *   glisser, les autres s'écartent, on relâche : elle se pose (vibration) ;
 * - balayer vers la droite : « Fait » ; vers la gauche : « Supprimer »
 *   (annulable) ;
 * - VoiceOver : actions « Monter » et « Descendre » sur chaque tâche.
 * L'ordre est enregistré (Todo.position) et suit sur tous les appareils.
 * `onDraggingChange` : la page coupe son défilement pendant le geste.
 */
export function DraggableTodoList({
  todos,
  horses,
  now,
  showHorses,
  onDraggingChange,
}: {
  todos: Todo[];
  horses: { id: string; name: string }[];
  now: Date;
  showHorses: (todo: Todo) => boolean;
  onDraggingChange: (dragging: boolean) => void;
}) {
  const colors = useThemeColors();
  const toast = useToast();
  const layouts = useRef<Record<string, Layout>>({});
  const [drag, setDrag] = useState<{ id: string; from: number } | null>(null);
  const [target, setTarget] = useState(-1);
  const [dy] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(0));
  // Décalage animé de chaque tâche pendant qu'une autre passe.
  const [offsets] = useState(() => new Map<string, Animated.Value>());
  // Miroir de l'état pour les gestionnaires du geste (créés une seule fois).
  const state = useRef({ drag, target, todos, moved: false });
  useLayoutEffect(() => {
    state.current.drag = drag;
    state.current.target = target;
    state.current.todos = todos;
  }, [drag, target, todos]);

  const offsetOf = useCallback(
    (id: string) => {
      let v = offsets.get(id);
      if (!v) {
        v = new Animated.Value(0);
        offsets.set(id, v);
      }
      return v;
    },
    [offsets]
  );

  // Les autres tâches s'écartent pour laisser la place à celle qu'on déplace.
  useEffect(() => {
    if (!drag) return;
    const h = layouts.current[drag.id]?.h ?? 0;
    todos.forEach((todo, i) => {
      if (todo.id === drag.id) return;
      let shift = 0;
      if (drag.from < target && i > drag.from && i <= target) shift = -h;
      if (drag.from > target && i < drag.from && i >= target) shift = h;
      const value = offsetOf(todo.id);
      if (prefersReducedMotion()) value.setValue(shift);
      else Animated.spring(value, { toValue: shift, useNativeDriver: true, speed: 24, bounciness: 4 }).start();
    });
  }, [drag, target, todos, offsetOf]);

  function start(id: string, from: number) {
    hapticTap();
    state.current.moved = false;
    dy.setValue(0);
    setDrag({ id, from });
    setTarget(from);
    onDraggingChange(true);
    if (!prefersReducedMotion()) Animated.spring(lift, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 6 }).start();
    else lift.setValue(1);
  }

  function finish() {
    const { drag: d, target: to, todos: list } = state.current;
    if (!d) return;
    for (const v of offsets.values()) v.setValue(0);
    dy.setValue(0);
    lift.setValue(0);
    if (to >= 0 && to !== d.from) {
      hapticSuccess();
      track("todo_reordered", { distance: Math.abs(to - d.from) });
      animateNextLayout();
      moveTodo(list, d.from, to);
    }
    setDrag(null);
    setTarget(-1);
    onDraggingChange(false);
  }

  // `finish` change à chaque rendu (onDraggingChange…) : le geste, créé une
  // fois, appelle toujours la dernière version.
  const finishRef = useRef(finish);
  useLayoutEffect(() => {
    finishRef.current = finish;
  });

  // Gestionnaires du geste, créés une fois après le montage (ils ne lisent
  // l'état qu'à travers `state`, jamais pendant le rendu).
  const [panHandlers, setPanHandlers] = useState<GestureResponderHandlers | undefined>(undefined);
  useEffect(() => {
    const responder = PanResponder.create({
        // Pris seulement après l'appui long : sinon le toucher reste aux
        // tâches (ouvrir, cocher) et au défilement de la page.
        onMoveShouldSetPanResponderCapture: () => state.current.drag !== null,
        onPanResponderTerminationRequest: () => false,
        // Pris = le doigt a bougé : la tâche qui perd le toucher ne doit pas
        // croire qu'on l'a relâchée sans bouger (cf. onPressOut plus bas).
        onPanResponderGrant: () => {
          state.current.moved = true;
        },
        onPanResponderMove: (_, g) => {
          const { drag: d, todos: list } = state.current;
          if (!d) return;
          state.current.moved = true;
          dy.setValue(g.dy);
          const me = layouts.current[d.id];
          if (!me) return;
          const center = me.y + me.h / 2 + g.dy;
          let to = 0;
          list.forEach((todo) => {
            if (todo.id === d.id) return;
            const l = layouts.current[todo.id];
            if (l && l.y + l.h / 2 < center) to++;
          });
          if (to !== state.current.target) {
            hapticSelection();
            setTarget(to);
          }
        },
        onPanResponderRelease: () => finishRef.current(),
        onPanResponderTerminate: () => finishRef.current(),
      });
    setPanHandlers(responder.panHandlers);
  }, [dy]);

  function remove(todo: Todo) {
    const removal = deleteTodoUndoable(todo.id);
    if (removal) toast.showUndo(t("Tâche supprimée"), removal);
  }

  return (
    <View {...panHandlers}>
      {todos.map((todo, index) => {
        const dragging = drag?.id === todo.id;
        const transform = dragging
          ? [{ translateY: dy }, { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }]
          : [{ translateY: offsetOf(todo.id) }];
        return (
          <Animated.View
            key={todo.id}
            onLayout={(e: LayoutChangeEvent) => {
              layouts.current[todo.id] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height };
            }}
            style={{
              transform,
              zIndex: dragging ? 10 : 0,
              backgroundColor: dragging ? colors.surface : undefined,
              borderRadius: 12,
              shadowColor: colors.text,
              shadowOpacity: dragging ? 0.15 : 0,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
            }}
            accessibilityActions={[
              ...(index > 0 ? [{ name: "moveUp", label: t("Monter") }] : []),
              ...(index < todos.length - 1 ? [{ name: "moveDown", label: t("Descendre") }] : []),
            ]}
            onAccessibilityAction={(e) => {
              const to = e.nativeEvent.actionName === "moveUp" ? index - 1 : index + 1;
              track("todo_reordered", { distance: 1, voiceover: true });
              moveTodo(todos, index, to);
            }}
          >
            <SwipeableRow
              leading={{
                label: t("Fait"),
                icon: "check",
                color: colors.success,
                onPress: () => {
                  hapticSuccess();
                  track("todo_completed", { horses: todo.horseIds.length, swipe: true });
                  animateNextLayout();
                  setTodoDone(todo.id, true);
                },
              }}
              trailing={{ label: t("Supprimer"), icon: "trash-can-outline", color: colors.danger, onPress: () => remove(todo) }}
            >
              <View style={{ backgroundColor: colors.surface }}>
                <TodoRow
                  todo={todo}
                  horses={horses}
                  now={now}
                  showHorses={showHorses(todo)}
                  onLongPress={() => start(todo.id, index)}
                  // Relâché sans avoir bougé : la tâche se repose.
                  onPressOut={() => {
                    if (state.current.drag && !state.current.moved) finish();
                  }}
                />
              </View>
            </SwipeableRow>
          </Animated.View>
        );
      })}
    </View>
  );
}
