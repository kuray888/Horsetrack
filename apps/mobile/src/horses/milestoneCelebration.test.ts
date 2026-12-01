import { describe, expect, it } from "vitest";
import { pendingCelebrations } from "./milestoneCelebration";

describe("badges à fêter", () => {
  it("premier passage : tout est noté, rien n'est fêté", () => {
    const r = pendingCelebrations(["h1:care-1", "h1:sessions-10"], null);
    expect(r.toCelebrate).toEqual([]);
    expect([...r.next].sort()).toEqual(["h1:care-1", "h1:sessions-10"]);
  });

  it("un badge obtenu par un soin ou un souvenir est fêté une seule fois", () => {
    const first = pendingCelebrations(["h1:care-1", "h1:photos-1"], new Set(["h1:care-1"]));
    expect(first.toCelebrate).toEqual(["h1:photos-1"]);
    expect(pendingCelebrations(["h1:care-1", "h1:photos-1"], first.next).toCelebrate).toEqual([]);
  });

  it("déblocage en nombre (données relues après connexion) : noté sans fête", () => {
    const r = pendingCelebrations(["a", "b", "c", "d"], new Set());
    expect(r.toCelebrate).toEqual([]);
    expect(r.next.size).toBe(4);
  });
});
