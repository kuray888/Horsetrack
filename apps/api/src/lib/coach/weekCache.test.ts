import { describe, expect, it } from "vitest";
import { MAX_WEEK_REGENERATIONS, weekCacheDecision } from "./weekCache";

const days = [{ targetDate: "2026-12-10" }] as never[];

describe("semaine du coach : jamais redemandée sans limite", () => {
  it("rien en cache : on la demande", () => {
    expect(weekCacheDecision(undefined, "fr", "2026-12-10")).toBe("generate");
  });
  it("mêmes jours, même langue : relue telle quelle", () => {
    expect(weekCacheDecision({ lang: "fr", dates: "2026-12-10", days }, "fr", "2026-12-10")).toBe("serve");
  });
  it("jours changés : refaite, au plus 3 fois par cheval et par semaine", () => {
    expect(weekCacheDecision({ lang: "fr", dates: "a", days, regenerations: 0 }, "fr", "b")).toBe("generate");
    expect(weekCacheDecision({ lang: "fr", dates: "a", days, regenerations: MAX_WEEK_REGENERATIONS - 1 }, "fr", "b")).toBe("generate");
    expect(weekCacheDecision({ lang: "fr", dates: "a", days, regenerations: MAX_WEEK_REGENERATIONS }, "fr", "b")).toBe("serve");
  });
  it("une ancienne ligne sans compteur compte pour zéro", () => {
    expect(weekCacheDecision({ lang: "fr", dates: "a", days }, "en", "a")).toBe("generate");
  });
});
