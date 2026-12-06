import { describe, expect, it } from "vitest";
import { addGesture, gestureDates, gestureToday } from "./gestures";

const at = (d: number, h = 9) => new Date(2026, 11, d, h);

describe("geste du jour", () => {
  it("un seul par cheval et par jour, le premier compte", () => {
    const a = addGesture({}, "h1", "carotte", at(10));
    const b = addGesture(a, "h1", "calin", at(10, 18));
    expect(b).toBe(a);
    expect(gestureToday(b, "h1", at(10, 20))?.kind).toBe("carotte");
    expect(gestureToday(b, "h1", at(11))).toBeNull();
    expect(gestureToday(b, "h2", at(10))).toBeNull();
  });

  it("chaque cheval a le sien, et les vieux gestes s'oublient", () => {
    let log = addGesture({}, "h1", "pansage", new Date(2026, 8, 1));
    log = addGesture(log, "h2", "carotte", at(10));
    log = addGesture(log, "h1", "calin", at(10));
    expect(gestureDates(log, "h1")).toHaveLength(1);
    expect(gestureDates(log, "h2")).toHaveLength(1);
    expect(gestureDates(log, null)).toEqual([]);
  });
});
