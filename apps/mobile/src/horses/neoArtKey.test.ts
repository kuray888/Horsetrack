import { describe, expect, it } from "vitest";
import { neoArtKey } from "./neoArtKey";

describe("neoArtKey", () => {
  it("un seul dessin par robe (décision du 2026-12-08) : la pose de la robe, même si une humeur est dessinée", () => {
    const all = new Set(["pose_bai", "pose_pie", "calme_bai", "calme_pie"]);
    expect(neoArtKey(all, "calme", "pie")).toBe("pose_pie");
    expect(neoArtKey(all, "rayonnant", "pie")).toBe("pose_pie");
    expect(neoArtKey(all, "calme", "bai")).toBe("pose_bai");
  });

  it("robe sans dessin : la pose du bai ; rien du tout : null", () => {
    const all = new Set(["pose_bai", "calme_bai"]);
    expect(neoArtKey(all, "calme", "rouan")).toBe("pose_bai");
    expect(neoArtKey(new Set(), "attend", "rouan")).toBeNull();
  });

  it("lot sans pose : l'humeur reste un repli", () => {
    expect(neoArtKey(new Set(["calme_pie"]), "calme", "pie")).toBe("calme_pie");
  });
});
