import { useSyncExternalStore } from "react";
import { readJsonChecked, removeJson, writeJson } from "@/lib/localStore";
import { pendingIdsFor } from "@/lib/syncQueue";
import { deleteTodoRemote, pullTodos, pushTodo } from "@/lib/cloudSync";
import { noteRemoteSnapshot, syncGuard } from "@/lib/remoteIndex";
import { TODO_TITLE_MAX, mergeTodosFromServer, positionForNewTodo, reorderTodos, type Todo } from "@/todos/todosModel";

/**
 * Tâches « À faire » : sur le téléphone d'abord, envoyées au serveur à chaque
 * modification (reprise par la file de synchro), relues avec le reste (cf.
 * lib/cloudRefresh.tsx). Même construction que tasks/tasksStore.ts.
 */

const KEY = "todos_v1";
type StoredTodo = Omit<Todo, "dueDate" | "doneAt"> & { dueDate: string | null; doneAt: string | null };

let todos: Todo[] = [];
let loaded = false;
let loadFailed = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

function persist() {
  // Lecture ratée : ne jamais écraser le fichier illisible par une liste vide.
  if (!loaded || loadFailed) return;
  void writeJson(
    KEY,
    todos.map((t): StoredTodo => ({ ...t, dueDate: t.dueDate?.toISOString() ?? null, doneAt: t.doneAt?.toISOString() ?? null }))
  );
}

function setTodos(next: Todo[]) {
  todos = next;
  persist();
  emit();
}

export function loadTodos(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    const { ok, value } = await readJsonChecked<StoredTodo[] | null>(KEY, null);
    if (!ok) loadFailed = true;
    if (value) {
      todos = value.map((t) => ({ ...t, horseIds: t.horseIds ?? [], dueDate: t.dueDate ? new Date(t.dueDate) : null, doneAt: t.doneAt ? new Date(t.doneAt) : null }));
    }
    loaded = true;
    emit();
  })();
  return loading;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void loadTodos();
  return () => listeners.delete(listener);
}

const getTodos = () => todos;
const getLoaded = () => loaded;

export function useTodos(): Todo[] {
  return useSyncExternalStore(subscribe, getTodos, getTodos);
}

/** Faux tant que le fichier local n'est pas lu : afficher un squelette plutôt
 * qu'un état vide trompeur. */
export function useTodosLoaded(): boolean {
  return useSyncExternalStore(subscribe, getLoaded, getLoaded);
}

function generateId(): string {
  return `td${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export type TodoInput = { title: string; horseIds: string[]; dueDate: Date | null };

export function addTodo(input: TodoInput): Todo {
  const now = new Date().toISOString();
  const todo: Todo = {
    id: generateId(),
    title: input.title.trim().slice(0, TODO_TITLE_MAX),
    horseIds: input.horseIds,
    dueDate: input.dueDate,
    doneAt: null,
    createdAt: now,
    updatedAt: now,
    position: positionForNewTodo(todos),
  };
  setTodos([...todos, todo]);
  pushTodo(todo).catch(() => {});
  return todo;
}

function patchTodo(id: string, patch: Partial<Omit<Todo, "id" | "createdAt" | "updatedAt">>): void {
  const current = todos.find((t) => t.id === id);
  if (!current) return;
  const next: Todo = { ...current, ...patch, updatedAt: new Date().toISOString() };
  setTodos(todos.map((t) => (t.id === id ? next : t)));
  pushTodo(next).catch(() => {});
}

export function updateTodo(id: string, input: TodoInput): void {
  patchTodo(id, { title: input.title.trim().slice(0, TODO_TITLE_MAX), horseIds: input.horseIds, dueDate: input.dueDate });
}

/** Glisser une tâche dans la liste affichée `ordered` (de `from` à `to`). */
export function moveTodo(ordered: Todo[], from: number, to: number): void {
  const changes = reorderTodos(ordered, from, to);
  if (changes.length === 0) return;
  const stamp = new Date().toISOString();
  const byId = new Map(changes.map((c) => [c.id, c.position]));
  const next = todos.map((t) => (byId.has(t.id) ? { ...t, position: byId.get(t.id)!, updatedAt: stamp } : t));
  setTodos(next);
  for (const t of next) if (byId.has(t.id)) pushTodo(t).catch(() => {});
}

export function setTodoDone(id: string, done: boolean): void {
  patchTodo(id, { doneAt: done ? new Date() : null });
}

/** Suppression annulable (cf. components/Toast.tsx `showUndo`) : la tâche
 * disparaît tout de suite ; le serveur n'est prévenu qu'au `commit`. */
/** Tâches supprimées dont l'annulation est encore possible : une relecture du
 * serveur pendant ces secondes ne doit pas les ramener (puis les renvoyer). */
const pendingRemoval = new Set<string>();

export function deleteTodoUndoable(id: string): { commit: () => void; undo: () => void } | null {
  const index = todos.findIndex((t) => t.id === id);
  if (index < 0) return null;
  const removed = todos[index];
  setTodos(todos.filter((t) => t.id !== id));
  pendingRemoval.add(id);
  return {
    commit: () => {
      deleteTodoRemote(id)
        .catch(() => {})
        .finally(() => pendingRemoval.delete(id));
    },
    undo: () => {
      pendingRemoval.delete(id);
      if (todos.some((t) => t.id === id)) return;
      const next = [...todos];
      next.splice(Math.min(index, next.length), 0, removed);
      setTodos(next);
    },
  };
}

export async function refreshTodos(pullStartedAt: number): Promise<void> {
  await loadTodos();
  if (loadFailed) return;
  const remote = await pullTodos().catch(() => null);
  if (!remote) return;
  const guard = syncGuard("todos", pullStartedAt, pendingIdsFor("todos"));
  const merged = mergeTodosFromServer(todos, remote, guard);
  const { toPush, changed } = merged;
  const items = merged.items.filter((t) => !pendingRemoval.has(t.id));
  // Tâches que le serveur n'a jamais reçues : renvoyées (cf. mergeTodosFromServer).
  for (const todo of toPush) if (!pendingRemoval.has(todo.id)) pushTodo(todo).catch(() => {});
  if (changed) setTodos(items);
  noteRemoteSnapshot("todos", remote.map((t) => t.id), pullStartedAt);
}

/** Déconnexion, suppression du compte, changement de compte. */
export async function clearTodos(): Promise<void> {
  todos = [];
  await removeJson(KEY);
  emit();
}
