import { describe, expect, it, vi } from "vitest";

vi.mock("@/today/weekNeedsStore", () => ({ getWeekNeedsState: () => ({ targets: {}, weeks: {} }) }));

import { celebrateBadge, celebrateSave, clearPendingReward, getPendingReward } from "./saveRewardStore";

describe("file des célébrations (une carte à la fois)", () => {
  it("un nouveau badge passe par la même carte que la récompense, avec le cheval", () => {
    celebrateBadge({ horseId: "h1", title: "Première séance", next: "prochain : 10 séances" });
    const p = getPendingReward();
    expect(p).toMatchObject({ kind: "badge", horseId: "h1", title: "Première séance", next: "prochain : 10 séances" });
    clearPendingReward(p!.id);
    expect(getPendingReward()).toBeNull();
  });

  it("une saisie reste une récompense de saisie", () => {
    celebrateSave("session", "h1");
    expect(getPendingReward()).toMatchObject({ kind: "session", horseId: "h1" });
    clearPendingReward(getPendingReward()!.id);
  });
});
