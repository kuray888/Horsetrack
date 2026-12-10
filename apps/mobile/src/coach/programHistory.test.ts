import { describe, expect, it } from "vitest";
import { activeBlock, addBlock, blockOptionsFor, finishedUnseenBlock, type ProgramBlock } from "./programHistory";

const block = (over: Partial<ProgramBlock>): ProgramBlock => ({ id: "b", horseId: "h1", kind: "focus", focus: "flat", startedAt: "2026-10-05", weeks: 6, exerciseIds: ["DRESSAGE_BASICS.0.0"], ...over });
const MONDAY = new Date(2026, 11, 14);

describe("historique des blocs", () => {
  it("le rang du bloc = les blocs d'objectif d'avant, et on évite les exercices du dernier", () => {
    const h = [block({ id: "a", startedAt: "2026-09-07" }), block({ id: "b", startedAt: "2026-10-19", exerciseIds: ["OBSTACLE.1.0"] })];
    expect(blockOptionsFor(h, "h1", MONDAY)).toEqual({ blockIndex: 2, avoidExerciseIds: ["OBSTACLE.1.0"] });
  });
  it("le bloc qui commence ce jour-là ne compte pas : le rouvrir le montre tel quel", () => {
    expect(blockOptionsFor([block({ startedAt: "2026-12-14" })], "h1", MONDAY)).toEqual({ blockIndex: 0, avoidExerciseIds: [] });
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
