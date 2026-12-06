import { describe, expect, it } from "vitest";
import { neoArtKey } from "./neoArtKey";

describe("neoArtKey", () => {
  it("prend l'humeur dans la robe, sinon la pose de la robe, sinon le bai", () => {
    const all = new Set(["pose_bai", "pose_pie", "calme_bai", "calme_pie"]);
    expect(neoArtKey(all, "calme", "pie")).toBe("calme_pie");
    expect(neoArtKey(all, "rayonnant", "pie")).toBe("pose_pie");
    expect(neoArtKey(all, "calme", "rouan")).toBe("calme_bai");
    expect(neoArtKey(all, "attend", "rouan")).toBe("pose_bai");
    expect(neoArtKey(new Set(), "attend", "rouan")).toBeNull();
  });
});
