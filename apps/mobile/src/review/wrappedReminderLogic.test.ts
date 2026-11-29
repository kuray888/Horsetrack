import { describe, expect, it } from "vitest";
import { wrappedReminderTrigger, wrappedSeasonYear, wrappedUrl } from "@/review/wrappedReminderLogic";

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h);

describe("wrappedReminderTrigger", () => {
  it("programmée d'avance : le 2 décembre à 18 h", () => {
    expect(wrappedReminderTrigger(at(2027, 10, 15))).toEqual(new Date(2027, 11, 2, 18));
  });
  it("en pleine saison : le lendemain à 18 h", () => {
    expect(wrappedReminderTrigger(at(2026, 11, 10))).toEqual(new Date(2026, 11, 11, 18));
  });
  it("jamais le 1er janvier ni après le 10 janvier", () => {
    expect(wrappedReminderTrigger(at(2026, 11, 31))).toEqual(new Date(2027, 0, 2, 18));
    expect(wrappedReminderTrigger(at(2027, 0, 10))).toBeNull();
  });
  it("en janvier, c'est l'année qui vient de finir", () => {
    expect(wrappedSeasonYear(at(2027, 0, 5))).toBe(2026);
    expect(wrappedSeasonYear(at(2026, 11, 5))).toBe(2026);
  });
  it("ouvre le Wrapped du bon cheval", () => {
    expect(wrappedUrl("h 1", 2026)).toBe("/wrapped?id=h%201&year=2026");
  });
});
