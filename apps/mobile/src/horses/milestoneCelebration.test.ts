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

describe("badges ajoutés par une mise à jour (rosette, 1.4.0)", () => {
  it("ceux déjà mérités au premier calcul sont notés sans fête, une seule fois", async () => {
    const { seedIntroducedBadges } = await import("./milestoneCelebration");
    const celebrated = new Set(["h1:sessions-10"]);
    const unlocked = ["h1:sessions-10", "h1:rosette-4", "h1:rosette-8", "h2:rosette-4"];
    const seeded = seedIntroducedBadges(unlocked, celebrated, ["rosette-"]);
    expect([...(seeded ?? [])].sort()).toEqual(["h1:rosette-4", "h1:rosette-8", "h1:sessions-10", "h2:rosette-4"]);
  });

  it("sans historique (premier lancement), rien à faire : tout est déjà noté sans fête", async () => {
    const { seedIntroducedBadges } = await import("./milestoneCelebration");
    expect(seedIntroducedBadges(["h1:rosette-4"], null, ["rosette-"])).toBeNull();
  });
});
