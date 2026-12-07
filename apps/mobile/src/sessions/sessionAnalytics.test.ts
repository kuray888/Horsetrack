import { describe, expect, it } from "vitest";
import { sessionCreatedProps } from "./sessionAnalytics";

describe("sessionCreatedProps", () => {
  it("séance seule : lot de 1, première du lot, non répétée", () => {
    expect(sessionCreatedProps({ completed: true, activityType: "flat" }, { source: "quick_add" })).toEqual({
      completed: true,
      activity: "flat",
      source: "quick_add",
      batch_size: 1,
      batch_index: 0,
      recurring: false,
    });
  });

  it("série : chaque séance dit sa place dans la saisie (batch_index 0 = une saisie)", () => {
    const props = sessionCreatedProps(
      { completed: false, activityType: "jumping" },
      { source: "form", batchSize: 13, batchIndex: 4, recurring: true }
    );
    expect(props).toMatchObject({ source: "form", batch_size: 13, batch_index: 4, recurring: true, completed: false });
  });
});
