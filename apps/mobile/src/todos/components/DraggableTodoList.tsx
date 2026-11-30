import { View } from "react-native";
import { SwipeableRow } from "@/components/SwipeableRow";
import { ReorderableList } from "@/components/ReorderableList";
import { useToast } from "@/components/Toast";
import { useThemeColors } from "@/theme/ThemeProvider";
import { hapticSuccess } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import type { Todo } from "@/todos/todosModel";
import { deleteTodoUndoable, moveTodo, setTodoDone } from "@/todos/todosStore";
import { TodoRow } from "@/todos/components/TodoRow";

/**
 * Tâches à faire qu'on réordonne au doigt (décision du 2026-11-30), sur
 * l'écran À faire comme dans la carte de l'Accueil et de la fiche du cheval :
 * - appui long, glisser, relâcher (cf. components/ReorderableList.tsx) ;
 * - balayer vers la droite : « Fait » ; vers la gauche : « Supprimer »
 *   (annulable).
 * L'ordre est enregistré (Todo.position) et suit sur tous les appareils.
 * `todos` peut n'être que le début de la liste ouverte (aperçu) : les
 * positions restent cohérentes, l'aperçu étant trié comme la liste entière.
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
  onDraggingChange?: (dragging: boolean) => void;
}) {
  const colors = useThemeColors();
  const toast = useToast();

  function remove(todo: Todo) {
    const removal = deleteTodoUndoable(todo.id);
    if (removal) toast.showUndo(t("Tâche supprimée"), removal);
  }

  return (
    <ReorderableList
      items={todos}
      keyOf={(todo) => todo.id}
      onDraggingChange={onDraggingChange}
      onMove={(from, to, { voiceover }) => {
        track("todo_reordered", voiceover ? { distance: 1, voiceover: true } : { distance: Math.abs(to - from) });
        moveTodo(todos, from, to);
      }}
      renderItem={(todo, _index, drag) => (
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
              onLongPress={drag.onLongPress}
              onPressOut={drag.onPressOut}
            />
          </View>
        </SwipeableRow>
      )}
    />
  );
}
