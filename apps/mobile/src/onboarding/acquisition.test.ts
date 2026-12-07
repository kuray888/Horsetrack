import { describe, expect, it } from "vitest";
import { ACQUISITION_SOURCES, acquisitionEventProps } from "./acquisition";

describe("question « Comment as-tu connu Horsetrack ? »", () => {
  it("identifiants stables et uniques, « Autre » en dernier", () => {
    const ids = ACQUISITION_SOURCES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.at(-1)).toBe("other");
    expect(ids).toEqual(expect.arrayContaining(["tiktok", "instagram", "word_of_mouth", "app_store"]));
  });

  it("l'événement porte la source et la range sur la personne dans PostHog", () => {
    expect(acquisitionEventProps("tiktok")).toEqual({ source: "tiktok", $set: { acquisition_source: "tiktok" } });
  });
});
