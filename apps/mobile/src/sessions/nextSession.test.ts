import { describe, expect, it } from "vitest";
import { DEFAULT_GAP_DAYS, suggestNextSession, usualGapDays } from "./nextSession";

const d = (day: number) => new Date(2026, 10, day, 10, 0);
const s = (id: string, day: number, completed = true, horseId: string | null = "h1") => ({
  id,
  horseId,
  date: d(day),
  completed,
});

describe("usualGapDays", () => {
  it("vaut 2 jours sans historique suffisant", () => {
    expect(usualGapDays([s("a", 1), s("b", 3)], "h1")).toBe(DEFAULT_GAP_DAYS);
  });

  it("prend la médiane des écarts entre séances faites du cheval", () => {
    const sessions = [s("a", 1), s("b", 4), s("c", 7), s("d", 10), s("x", 11, true, "h2"), s("p", 12, false)];
    expect(usualGapDays(sessions, "h1")).toBe(3);
  });

  it("compte deux séances le même jour comme un seul jour", () => {
    const sessions = [s("a", 1), s("b", 1), s("c", 2), s("d", 3), s("e", 4)];
    expect(usualGapDays(sessions, "h1")).toBe(1);
  });

  it("est bornée entre 1 et 7 jours", () => {
    expect(usualGapDays([s("a", 1), s("b", 15), s("c", 29)], "h1")).toBe(7);
  });
});

describe("suggestNextSession", () => {
  it("ne propose rien si une séance est déjà prévue pour ce cheval", () => {
    const done = s("a", 20);
    expect(suggestNextSession(done, [done, s("next", 22, false)], d(20))).toBeNull();
  });

  it("ignore une séance prévue pour un autre cheval, ou passée", () => {
    const done = s("a", 20);
    const sessions = [done, s("other", 22, false, "h2"), s("old", 10, false)];
    expect(suggestNextSession(done, sessions, d(20))).toEqual(new Date(2026, 10, 22));
  });

  it("ne propose jamais une date passée : au plus tôt demain", () => {
    const done = s("a", 10);
    expect(suggestNextSession(done, [done], d(20))).toEqual(new Date(2026, 10, 21));
  });
});
