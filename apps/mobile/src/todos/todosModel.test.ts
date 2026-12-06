import { describe, expect, it } from "vitest";
import { horsesLabel, isDueToday, isOverdue, mergeTodosFromServer, toggleHorse, visibleTodos, type Todo } from "./todosModel";

const NOW = new Date(2026, 10, 19, 15, 0);
const day = (offset: number) => new Date(2026, 10, 19 + offset);

function todo(id: string, patch: Partial<Todo> = {}): Todo {
  return { id, title: id, horseIds: [], dueDate: null, doneAt: null, createdAt: `2026-11-0${id.length}T00:00:00Z`, updatedAt: "2026-11-01T00:00:00Z", ...patch };
}

const KNOWN = new Set(["p", "t", "e"]);

describe("visibleTodos", () => {
  it("à faire : datées d'abord (retards en tête), puis sans date par ancienneté", () => {
    const list = [
      todo("sans1", { createdAt: "2026-11-02T00:00:00Z" }),
      todo("demain", { dueDate: day(1) }),
      todo("hier", { dueDate: day(-1) }),
      todo("sans0", { createdAt: "2026-11-01T00:00:00Z" }),
      todo("aujourdhui", { dueDate: day(0) }),
    ];
    expect(visibleTodos(list, KNOWN, NOW).open.map((t) => t.id)).toEqual(["hier", "aujourdhui", "demain", "sans0", "sans1"]);
  });

  it("fait : les 7 derniers jours seulement, la plus récente d'abord", () => {
    const list = [
      todo("vieux", { doneAt: day(-8) }),
      todo("recent", { doneAt: day(-1) }),
      todo("ce-matin", { doneAt: new Date(2026, 10, 19, 9) }),
    ];
    expect(visibleTodos(list, KNOWN, NOW).done.map((t) => t.id)).toEqual(["ce-matin", "recent"]);
  });

  it("fiche d'un cheval : seulement les tâches qui le visent, y compris celles à plusieurs", () => {
    const list = [todo("p-seul", { horseIds: ["p"] }), todo("p-et-t", { horseIds: ["p", "t"] }), todo("t-seul", { horseIds: ["t"] }), todo("moi")];
    expect(visibleTodos(list, KNOWN, NOW, "p").open.map((t) => t.id).sort()).toEqual(["p-et-t", "p-seul"]);
  });

  it("cheval disparu : retiré de la tâche, qui reste visible dans la liste générale", () => {
    const list = [todo("x", { horseIds: ["disparu"] }), todo("y", { horseIds: ["p", "disparu"] })];
    const { open } = visibleTodos(list, KNOWN, NOW);
    expect(open.find((t) => t.id === "x")?.horseIds).toEqual([]);
    expect(open.find((t) => t.id === "y")?.horseIds).toEqual(["p"]);
    expect(visibleTodos(list, KNOWN, NOW, "disparu").open).toEqual([]);
  });
});

describe("retard et jour même", () => {
  it("en retard la veille, pas le jour même, jamais une fois cochée", () => {
    expect(isOverdue(todo("a", { dueDate: day(-1) }), NOW)).toBe(true);
    expect(isOverdue(todo("a", { dueDate: day(0) }), NOW)).toBe(false);
    expect(isOverdue(todo("a", { dueDate: day(-1), doneAt: NOW }), NOW)).toBe(false);
    expect(isDueToday(todo("a", { dueDate: new Date(2026, 10, 19, 0, 0) }), NOW)).toBe(true);
  });
});

describe("horsesLabel", () => {
  const horses = [{ id: "p", name: "Pirate" }, { id: "t", name: "Tornade" }, { id: "e", name: "Éclair" }];
  const words = { and: "et", all: "Tous tes chevaux" };
  it("nomme un, deux ou plusieurs chevaux, ou « tous »", () => {
    expect(horsesLabel([], horses, words)).toBeNull();
    expect(horsesLabel(["t"], horses, words)).toBe("Tornade");
    expect(horsesLabel(["t", "p"], horses, words)).toBe("Pirate et Tornade");
    expect(horsesLabel(["p", "t", "e"], horses, words)).toBe("Tous tes chevaux");
    expect(horsesLabel(["p", "t"], horses.slice(0, 2), words)).toBe("Pirate et Tornade");
  });
});

describe("toggleHorse", () => {
  it("ajoute et retire en gardant l'ordre de l'écurie", () => {
    const order = ["p", "t", "e"];
    expect(toggleHorse([], "e", order)).toEqual(["e"]);
    expect(toggleHorse(["e"], "p", order)).toEqual(["p", "e"]);
    expect(toggleHorse(["p", "e"], "p", order)).toEqual(["e"]);
  });
});

describe("mergeTodosFromServer", () => {
  const guard = (known: string[] = [], protectedIds: string[] = []) => ({
    isProtected: (id: string) => protectedIds.includes(id),
    isKnown: (id: string) => known.includes(id),
    isRecentlyDeleted: () => false,
  });

  it("une tâche jamais reçue par le serveur est gardée ET renvoyée, jamais jetée", () => {
    // Cas réel : la table n'existait pas encore en base, les essais de la file
    // de reprise sont épuisés. La relecture suivante la supprimait du téléphone.
    const { items, toPush } = mergeTodosFromServer([todo("a")], [], guard());
    expect(items.map((t) => t.id)).toEqual(["a"]);
    expect(toPush.map((t) => t.id)).toEqual(["a"]);
  });

  it("une tâche supprimée sur un autre appareil disparaît ici, sans être renvoyée", () => {
    const { items, toPush } = mergeTodosFromServer([todo("a")], [], guard(["a"]));
    expect(items).toEqual([]);
    expect(toPush).toEqual([]);
  });

  it("une tâche créée ailleurs arrive ; la version du serveur l'emporte, sauf modification en cours", () => {
    const local = todo("a", { title: "local" });
    const remote = [todo("a", { title: "serveur" }), todo("b")];
    expect(mergeTodosFromServer([local], remote, guard(["a"])).items.map((t) => t.title)).toEqual(["serveur", "b"]);
    expect(mergeTodosFromServer([local], remote, guard(["a"], ["a"])).items.map((t) => t.title)).toEqual(["local", "b"]);
  });
});

describe("ordre choisi à la main", () => {
  const mk = (id: string, patch: Partial<import("./todosModel").Todo> = {}) =>
    ({ id, title: id, horseIds: [], dueDate: null, doneAt: null, createdAt: `2026-11-0${id.length}`, updatedAt: "2026-11-01", ...patch }) as import("./todosModel").Todo;

  it("les tâches placées passent devant, dans leur ordre ; les autres gardent le tri d'avant", async () => {
    const { compareOpen } = await import("./todosModel");
    const list = [mk("a", { dueDate: new Date(2026, 10, 1) }), mk("bb", { position: 1 }), mk("ccc", { position: 0 })];
    expect([...list].sort(compareOpen).map((t) => t.id)).toEqual(["ccc", "bb", "a"]);
  });

  it("déplacer renumérote seulement ce qui change", async () => {
    const { reorderTodos } = await import("./todosModel");
    const list = [mk("a"), mk("b"), mk("c")];
    expect(reorderTodos(list, 2, 0)).toEqual([
      { id: "c", position: 0 },
      { id: "a", position: 1 },
      { id: "b", position: 2 },
    ]);
    const placed = [mk("a", { position: 0 }), mk("b", { position: 1 }), mk("c", { position: 2 })];
    expect(reorderTodos(placed, 1, 2)).toEqual([
      { id: "c", position: 1 },
      { id: "b", position: 2 },
    ]);
    expect(reorderTodos(placed, 1, 1)).toEqual([]);
  });

  it("une nouvelle tâche va en haut d'une liste déjà ordonnée, sinon rien ne change", async () => {
    const { positionForNewTodo } = await import("./todosModel");
    expect(positionForNewTodo([mk("a")])).toBeNull();
    expect(positionForNewTodo([mk("a", { position: 0 }), mk("b", { position: 3 })])).toBe(-1);
  });
});

describe("mergeTodosFromServer : ordre", () => {
  const guard = { isProtected: () => false, isKnown: () => true, isRecentlyDeleted: () => false };
  it("base sans la colonne position : l'ordre du téléphone est gardé", () => {
    const local = [todo("a", { position: 3 })];
    const remote = [todo("a", { updatedAt: "2026-11-02T00:00:00Z" })];
    delete (remote[0] as Partial<Todo>).position;
    expect(mergeTodosFromServer(local, remote, guard).items[0].position).toBe(3);
  });
  it("le serveur connaît l'ordre : c'est le sien qui compte", () => {
    const local = [todo("a", { position: 3 })];
    const remote = [todo("a", { updatedAt: "2026-11-02T00:00:00Z", position: 0 })];
    expect(mergeTodosFromServer(local, remote, guard).items[0].position).toBe(0);
  });
});
