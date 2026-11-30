import { describe, expect, it } from "vitest";
import { bravoNames, isMine, pickReceivedBravo, type BravoRow } from "./bravo";

const now = new Date(2026, 11, 10, 12);
const row = (id: string, userId: string, targetId: string, daysAgo: number): BravoRow => ({
  id,
  userId,
  targetType: "session",
  targetId,
  createdAt: new Date(now.getTime() - daysAgo * 86_400_000),
});

describe("isMine", () => {
  it("créée, montée ou cochée par moi ; sans auteur : au propriétaire", () => {
    expect(isMine({ createdByUserId: "me" }, "me", false)).toBe(true);
    expect(isMine({ createdByUserId: "owner", riderUserId: "me" }, "me", false)).toBe(true);
    expect(isMine({ createdByUserId: "owner", doneByUserId: "me" }, "me", false)).toBe(true);
    expect(isMine({ createdByUserId: "marie" }, "me", true)).toBe(false);
    expect(isMine({ createdByUserId: null }, "me", true)).toBe(true);
    expect(isMine({}, "me", false)).toBe(false);
  });
});

describe("pickReceivedBravo", () => {
  const mineTargets = new Set(["session:s1", "session:s2"]);
  it("le plus récent, pas vu, d'un autre, sur ce que j'ai fait", () => {
    const rows = [row("r1", "marie", "s1", 3), row("r2", "paul", "s2", 1), row("r3", "me", "s1", 0), row("r4", "paul", "s9", 0)];
    expect(pickReceivedBravo({ rows, me: "me", mineTargets, seen: new Set(), now })).toMatchObject({ id: "r2", userId: "paul", others: 0 });
    expect(pickReceivedBravo({ rows, me: "me", mineTargets, seen: new Set(["r2"]), now })?.id).toBe("r1");
    expect(pickReceivedBravo({ rows, me: "me", mineTargets, seen: new Set(["r1", "r2"]), now })).toBeNull();
  });
  it("compte les autres sur la même séance, ignore les vieux bravos", () => {
    const rows = [row("r1", "marie", "s1", 1), row("r2", "paul", "s1", 2), row("r3", "luc", "s1", 30)];
    expect(pickReceivedBravo({ rows, me: "me", mineTargets, seen: new Set(), now })).toMatchObject({ id: "r1", others: 1 });
  });
});

describe("bravoNames", () => {
  it("sans moi ni doublon, inconnus ignorés", () => {
    const names = { marie: "Marie", paul: "Paul" } as Record<string, string>;
    expect(bravoNames([{ userId: "marie" }, { userId: "me" }, { userId: "marie" }, { userId: "x" }, { userId: "paul" }], "me", (id) => names[id] ?? null)).toEqual(["Marie", "Paul"]);
  });
});
