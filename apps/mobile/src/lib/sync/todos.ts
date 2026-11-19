import { supabase } from "@/lib/supabase";
import { parseServerDate, parseServerDateOrNull } from "@/lib/serverDate";
import type { Todo } from "@/todos/todosModel";
import { settleWrite } from "./shared";

/** Tâches « À faire » (cf. todos/todosModel.ts, rls.sql « a-faire ») :
 * personnelles, rattachées au compte connecté. */

export async function pushTodoImpl(todo: Todo, stamp?: number): Promise<void> {
  // Session locale (pas d'aller-retour réseau) ; sans compte, rien à envoyer :
  // la tâche reste sur l'appareil et repartira avec la prochaine relecture.
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;
  const row = {
    id: todo.id,
    userId,
    title: todo.title,
    horseIds: todo.horseIds,
    dueDate: todo.dueDate?.toISOString() ?? null,
    doneAt: todo.doneAt?.toISOString() ?? null,
    updatedAt: todo.updatedAt,
  };
  const { error } = await supabase.from("todos").upsert(row);
  await settleWrite("pushTodo", "todos", todo.id, error, row, stamp);
}

export async function deleteTodoRemoteImpl(id: string, stamp?: number): Promise<void> {
  const { error } = await supabase.from("todos").delete().eq("id", id);
  await settleWrite("deleteTodoRemote", "todos", id, error, undefined, stamp);
}

type TodoRow = {
  id: string;
  title: string;
  horseIds: string[] | null;
  dueDate: string | null;
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Tâches du compte ; null si la lecture échoue, table absente comprise
 * (base pas encore migrée) : l'appelant garde alors ce qu'il a. */
export async function pullTodos(): Promise<Todo[] | null> {
  const { data, error } = await supabase.from("todos").select("id, title, horseIds, dueDate, doneAt, createdAt, updatedAt");
  if (error || !data) return null;
  return (data as TodoRow[]).map((r) => ({
    id: r.id,
    title: r.title,
    horseIds: r.horseIds ?? [],
    dueDate: parseServerDateOrNull(r.dueDate),
    doneAt: parseServerDateOrNull(r.doneAt),
    createdAt: parseServerDate(r.createdAt).toISOString(),
    updatedAt: parseServerDate(r.updatedAt).toISOString(),
  }));
}
