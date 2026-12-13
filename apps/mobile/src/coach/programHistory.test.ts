import { describe, expect, it } from "vitest";
import { activeBlock, addBlock, blockOptionsFor, finishedUnseenBlock, homeProgramRow, mergeBlocksFromServer, type ProgramBlock } from "./programHistory";

const block = (over: Partial<ProgramBlock>): ProgramBlock => ({ id: "b", horseId: "h1", kind: "focus", focus: "flat", startedAt: "2026-10-05", weeks: 6, exerciseIds: ["DRESSAGE_BASICS.0.0"], ...over });
const MONDAY = new Date(2026, 11, 14);

describe("historique des blocs", () => {
  it("le rang du bloc = les blocs d'objectif d'avant, et on évite les exercices de tous (décision du 2026-12-14)", () => {
    const h = [block({ id: "a", startedAt: "2026-09-07", exerciseIds: ["DRESSAGE_BASICS.2.1"] }), block({ id: "b", startedAt: "2026-10-19", exerciseIds: ["OBSTACLE.1.0"] })];
    expect(blockOptionsFor(h, "h1", MONDAY)).toEqual({ blockIndex: 2, avoidExerciseIds: ["DRESSAGE_BASICS.2.1", "OBSTACLE.1.0"], levelShift: 0 });
  });
  it("le bloc qui commence ce jour-là ne compte pas : le rouvrir le montre tel quel", () => {
    expect(blockOptionsFor([block({ startedAt: "2026-12-14" })], "h1", MONDAY)).toEqual({ blockIndex: 0, avoidExerciseIds: [], levelShift: 0 });
  });
  it("un concours ou une reprise ne comptent pas comme bloc d'objectif ; un autre cheval non plus", () => {
    const h = [block({ id: "c", kind: "competition", focus: undefined }), block({ id: "d", horseId: "h2" })];
    expect(blockOptionsFor(h, "h1", MONDAY).blockIndex).toBe(0);
  });
  it("ajouter le même bloc le remplace ; au plus 24 gardés", () => {
    expect(addBlock([block({ weeks: 4 })], block({ weeks: 6 }))).toHaveLength(1);
    let h: ProgramBlock[] = [];
    for (let i = 0; i < 30; i++) h = addBlock(h, block({ id: `x${i}`, startedAt: `2026-01-${String((i % 28) + 1).padStart(2, "0")}` }));
    expect(h).toHaveLength(24);
  });
  it("bloc en cours : jusqu'à la fin de sa dernière semaine", () => {
    const h = [block({ startedAt: "2026-11-23" })]; // fini le 4 janvier
    expect(activeBlock(h, "h1", new Date(2026, 11, 20))).not.toBeNull();
    expect(activeBlock(h, "h1", new Date(2027, 0, 5))).toBeNull();
    expect(activeBlock(h, "h2", new Date(2026, 11, 20))).toBeNull();
  });
});

describe("bloc fini, bilan pas encore ouvert", () => {
  const b = block({ startedAt: "2026-11-02" }); // fini le 14 décembre
  it("apparaît après sa dernière semaine, une fois", () => {
    expect(finishedUnseenBlock([b], "h1", new Date(2026, 11, 10))).toBeNull();
    expect(finishedUnseenBlock([b], "h1", new Date(2026, 11, 15))?.id).toBe("b");
    expect(finishedUnseenBlock([{ ...b, summarySeenAt: "2026-12-15" }], "h1", new Date(2026, 11, 16))).toBeNull();
  });
  it("jamais pour un bloc arrêté", () => {
    expect(finishedUnseenBlock([{ ...b, status: "abandoned" }], "h1", new Date(2026, 11, 15))).toBeNull();
  });
});

describe("fusion avec le serveur", () => {
  const at = (updatedAt: string, over: Partial<ProgramBlock> = {}) => block({ updatedAt, ...over });
  it("la version la plus récente gagne, dans les deux sens", () => {
    const newerRemote = mergeBlocksFromServer([at("2026-12-01T10:00:00Z")], [at("2026-12-02T10:00:00Z", { status: "abandoned" })]);
    expect(newerRemote.items[0].status).toBe("abandoned");
    expect(newerRemote.toPush).toEqual([]);
    const newerLocal = mergeBlocksFromServer([at("2026-12-03T10:00:00Z", { status: "abandoned" })], [at("2026-12-02T10:00:00Z")]);
    expect(newerLocal.items[0].status).toBe("abandoned");
    expect(newerLocal.toPush).toHaveLength(1);
  });
  it("un bloc que le serveur n'a pas est gardé et renvoyé ; un bloc d'un autre appareil est ajouté", () => {
    const r = mergeBlocksFromServer([at("2026-12-01T10:00:00Z", { id: "a" })], [at("2026-12-01T10:00:00Z", { id: "z", startedAt: "2026-11-02" })]);
    expect(r.items.map((b) => b.id).sort()).toEqual(["a", "z"]);
    expect(r.toPush.map((b) => b.id)).toEqual(["a"]);
    expect(r.changed).toBe(true);
  });
  it("un bloc en cours d'envoi garde sa version locale, sans renvoi ; un bloc protégé du serveur n'est pas ajouté", () => {
    const local = at("2026-12-05T10:00:00Z", { status: "abandoned" });
    const r = mergeBlocksFromServer([local], [at("2026-12-09T10:00:00Z"), at("2026-12-09T10:00:00Z", { id: "z" })], (id) => id === "b" || id === "z");
    expect(r.items.map((b) => [b.id, b.status])).toEqual([["b", "abandoned"]]);
    expect(r.toPush).toEqual([]);
  });
  it("rien à faire quand tout est pareil", () => {
    const r = mergeBlocksFromServer([at("2026-12-01T10:00:00Z")], [at("2026-12-01T10:00:00Z")]);
    expect(r).toMatchObject({ changed: false, toPush: [] });
  });
  it("une ancienne ligne sans date est remplacée par celle du serveur", () => {
    const r = mergeBlocksFromServer([block({})], [at("2026-12-01T10:00:00Z", { status: "abandoned" })]);
    expect(r.items[0].status).toBe("abandoned");
  });
});

describe("ligne programme de l'Accueil", () => {
  it("aucun bloc : l'invitation à en choisir un", () => {
    expect(homeProgramRow([], "h1", MONDAY)).toEqual({ kind: "discover" });
  });
  it("un bloc en cours : sa progression", () => {
    const b = block({ startedAt: "2026-12-07" });
    expect(homeProgramRow([b], "h1", MONDAY)).toMatchObject({ kind: "running", block: { id: "b" } });
  });
  it("un bilan attend : rien (la carte « Bloc terminé » s'en charge) ; bilan vu : le bloc suivant", () => {
    const done = block({ startedAt: "2026-10-05" });
    expect(homeProgramRow([done], "h1", MONDAY)).toBeNull();
    expect(homeProgramRow([{ ...done, summarySeenAt: "2026-11-20" }], "h1", MONDAY)).toEqual({ kind: "next" });
  });
});

describe("bloc qui commence lundi prochain", () => {
  it("il est déjà en cours aujourd'hui : visible, et un seul bloc à la fois", () => {
    const upcoming = block({ startedAt: "2026-12-21" });
    expect(activeBlock([upcoming], "h1", MONDAY)?.id).toBe("b");
    expect(homeProgramRow([upcoming], "h1", MONDAY)).toMatchObject({ kind: "running" });
  });
});

describe("un bloc commencé avant la table du serveur repart dès qu'elle existe", () => {
  it("protégé (écriture restée en attente) et absent du serveur : il est renvoyé", async () => {
    const { mergeBlocksFromServer } = await import("@/coach/programHistory");
    const local = [{ id: "b1", horseId: "h", kind: "focus", focus: "flat", startedAt: "2026-12-07", weeks: 6, exerciseIds: [], sessions: [], blockIndex: 0, avoidExerciseIds: [], status: "active", updatedAt: "2026-12-07T10:00:00.000Z" }] as never;
    const r = mergeBlocksFromServer(local, [], (id: string) => id === "b1");
    expect(r.toPush.map((b: { id: string }) => b.id)).toEqual(["b1"]);
  });
});
