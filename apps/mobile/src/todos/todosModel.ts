import { mergeRemote, unsyncedLocalIds } from "@/lib/mergeRemote";
import type { SyncGuard } from "@/lib/remoteIndex";

/**
 * Tâches « À faire » (1.4.0) : personnelles, pour aucun, un ou plusieurs
 * chevaux, cochées une fois pour tous. Logique pure, testée
 * (todosModel.test.ts) ; l'état vit dans todosStore.ts.
 */

export type Todo = {
  id: string;
  title: string;
  /** Chevaux concernés ; vide = « pour moi », sans cheval. */
  horseIds: string[];
  /** Jour visé (minuit local) ; null = sans date. */
  dueDate: Date | null;
  /** Cochée le … ; null = à faire. */
  doneAt: Date | null;
  createdAt: string;
  updatedAt: string;
  /** Ordre choisi en faisant glisser (le plus petit en haut) ; null/absent :
   * jamais déplacée, triée comme avant (cf. compareOpen). */
  position?: number | null;
};

export const TODO_TITLE_MAX = 200;

/** Une tâche cochée reste visible ce temps-là dans « Fait », puis disparaît
 * des listes (elle reste en base). */
export const DONE_VISIBLE_DAYS = 7;

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function isOverdue(todo: Todo, now: Date): boolean {
  return !todo.doneAt && !!todo.dueDate && startOfDay(todo.dueDate) < startOfDay(now);
}

export function isDueToday(todo: Todo, now: Date): boolean {
  return !todo.doneAt && !!todo.dueDate && startOfDay(todo.dueDate) === startOfDay(now);
}

/** Ordre des tâches à faire : celles placées à la main (glisser) en tête,
 * dans cet ordre ; puis datées d'abord (la plus proche, retards en
 * tête), puis sans date, de la plus ancienne à la plus récente. */
export function compareOpen(a: Todo, b: Todo): number {
  // Ordre choisi à la main d'abord : il passe avant les dates.
  const pa = a.position ?? null;
  const pb = b.position ?? null;
  if (pa !== null && pb !== null && pa !== pb) return pa - pb;
  if (pa !== null && pb === null) return -1;
  if (pa === null && pb !== null) return 1;
  if (a.dueDate && b.dueDate) {
    const d = startOfDay(a.dueDate) - startOfDay(b.dueDate);
    if (d !== 0) return d;
  } else if (a.dueDate) return -1;
  else if (b.dueDate) return 1;
  return a.createdAt.localeCompare(b.createdAt);
}

/**
 * Tâches visibles pour une liste. `horseId` : seulement celles qui visent ce
 * cheval (fiche du cheval) ; absent : toutes. Les chevaux inconnus (supprimés,
 * partage quitté) sont retirés de `horseIds` à l'affichage ; une tâche qui ne
 * visait QUE des chevaux disparus reste visible dans la liste générale
 * (elle devient « pour moi ») — on ne perd jamais une tâche en silence.
 */
export function visibleTodos(
  todos: Todo[],
  knownHorseIds: ReadonlySet<string>,
  now: Date,
  horseId?: string
): { open: Todo[]; done: Todo[] } {
  const doneSince = now.getTime() - DONE_VISIBLE_DAYS * 86_400_000;
  const cleaned = todos.map((t) => {
    const ids = t.horseIds.filter((id) => knownHorseIds.has(id));
    return ids.length === t.horseIds.length ? t : { ...t, horseIds: ids };
  });
  const scoped = horseId ? cleaned.filter((t) => t.horseIds.includes(horseId)) : cleaned;
  const open = scoped.filter((t) => !t.doneAt).sort(compareOpen);
  const done = scoped
    .filter((t) => t.doneAt && t.doneAt.getTime() >= doneSince)
    .sort((a, b) => b.doneAt!.getTime() - a.doneAt!.getTime());
  return { open, done };
}

/** « Pirate », « Pirate et Tornade », « Pirate, Tornade et Éclair »,
 * « Tous tes chevaux » ; null pour une tâche sans cheval. `and` et `all` sont
 * passés traduits par l'appelant (logique sans i18n). */
export function horsesLabel(
  horseIds: string[],
  horses: { id: string; name: string }[],
  words: { and: string; all: string }
): string | null {
  const names = horses.filter((h) => horseIds.includes(h.id)).map((h) => h.name);
  if (names.length === 0) return null;
  if (names.length === horses.length && horses.length > 2) return words.all;
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} ${words.and} ${names[names.length - 1]}`;
}

/** Ajoute ou retire un cheval de la sélection, dans l'ordre de l'écurie. */
export function toggleHorse(selected: string[], horseId: string, order: string[]): string[] {
  const next = selected.includes(horseId) ? selected.filter((id) => id !== horseId) : [...selected, horseId];
  return order.filter((id) => next.includes(id));
}

/**
 * Fusion d'une relecture du serveur avec les tâches locales (règles de
 * lib/mergeRemote.ts, comme les objectifs) : jamais de saisie locale perdue.
 * `toPush` : tâches que le serveur n'a JAMAIS reçues (table absente au moment
 * de l'envoi, essais de la file épuisés…) — à renvoyer au lieu de les laisser
 * disparaître à la relecture suivante.
 */
export function mergeTodosFromServer(
  local: Todo[],
  remote: Todo[],
  guard: SyncGuard
): { items: Todo[]; toPush: Todo[]; changed: boolean } {
  const resend = new Set(unsyncedLocalIds(local, remote, guard));
  // Base pas encore migrée (colonne `position` absente) : la relecture ne dit
  // rien de l'ordre, on garde celui du téléphone au lieu de l'effacer.
  const localPos = new Map(local.map((t) => [t.id, t.position]));
  const withPos = remote.map((t) => (t.position === undefined && localPos.get(t.id) != null ? { ...t, position: localPos.get(t.id) } : t));
  const result = mergeRemote(local, withPos, guard);
  return { items: result.items, toPush: local.filter((t) => resend.has(t.id)), changed: result.changed };
}

/**
 * Déplacer une tâche (glisser) : la liste affichée `ordered` passe de
 * `from` à `to`, et chaque tâche reçoit sa place (0, 1, 2…). Renvoie
 * seulement les tâches dont la place change, à enregistrer.
 */
export function reorderTodos(ordered: Todo[], from: number, to: number): { id: string; position: number }[] {
  if (from === to || from < 0 || to < 0 || from >= ordered.length || to >= ordered.length) return [];
  const next = [...ordered];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next
    .map((t, i) => ({ id: t.id, position: i, before: t.position ?? null }))
    .filter((x) => x.before !== x.position)
    .map(({ id, position }) => ({ id, position }));
}

/** Place d'une nouvelle tâche : en haut si l'utilisateur a déjà ordonné sa
 * liste (sinon elle se perdrait sous les tâches placées), null sinon. */
export function positionForNewTodo(todos: Todo[]): number | null {
  const placed = todos.filter((t) => !t.doneAt && typeof t.position === "number").map((t) => t.position as number);
  return placed.length > 0 ? Math.min(...placed) - 1 : null;
}
