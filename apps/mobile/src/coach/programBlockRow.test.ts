import { describe, expect, it } from "vitest";
import { blockToRow, rowToBlock } from "./programBlockRow";
import type { ProgramBlock } from "./programHistory";

const block: ProgramBlock = {
  id: "h1:focus:flat:2026-12-07",
  horseId: "h1",
  kind: "focus",
  focus: "flat",
  startedAt: "2026-12-07",
  createdOn: "2026-12-06",
  weeks: 6,
  exerciseIds: ["DRESSAGE_BASICS.0.0"],
  sessions: [{ date: "2026-12-08", type: "DRESSAGE_BASICS", durationMin: 40, intensity: "LOW", exerciseIds: ["DRESSAGE_BASICS.0.0"] }],
  blockIndex: 2,
  avoidExerciseIds: ["OBSTACLE.1.0"],
  status: "active",
  adaptedAt: "2026-12-14",
  updatedAt: "2026-12-10T10:00:00.000Z",
};

describe("bloc ↔ ligne du serveur", () => {
  it("fait l'aller-retour sans rien perdre", () => {
    expect(rowToBlock(blockToRow(block, "u1"))).toEqual(block);
  });
  it("les colonnes portent ce que le serveur contrôle, `data` le reste", () => {
    const row = blockToRow(block, "u1");
    expect(row).toMatchObject({ userId: "u1", kind: "focus", startedAt: "2026-12-07", weeks: 6, status: "active" });
    expect(Object.keys(row.data ?? {})).toEqual(expect.arrayContaining(["focus", "sessions", "blockIndex", "avoidExerciseIds"]));
  });
  it("un bloc sans état part avec un état vide, et revient sans", () => {
    const { status: _status, ...noStatus } = block;
    const back = rowToBlock(blockToRow(noStatus, "u1"));
    expect(back?.status).toBeUndefined();
  });
  it("une ligne inexploitable est ignorée, jamais un plantage", () => {
    expect(rowToBlock({ id: "x" })).toBeNull();
    expect(rowToBlock({ id: "x", horseId: "h", startedAt: "2026-12-07", kind: "concours", weeks: 6 })).toBeNull();
    expect(rowToBlock({ id: "x", horseId: "h", startedAt: "2026-12-07", kind: "fitness", weeks: 6, data: "n'importe quoi" as never, status: "perdu" })).toMatchObject({ id: "x", exerciseIds: [] });
  });
});

describe("l'heure du serveur est lue en UTC, quel que soit le fuseau de l'appareil", () => {
  it("une chaîne sans « Z » (PostgREST) ne décale pas updatedAt", () => {
    const oldTz = process.env.TZ;
    process.env.TZ = "Europe/Paris";
    try {
      const row = { ...blockToRow(block, "u1"), updatedAt: "2026-12-10T10:00:00.123" };
      expect(rowToBlock(row)?.updatedAt).toBe("2026-12-10T10:00:00.123Z");
    } finally {
      process.env.TZ = oldTz;
    }
  });
});
