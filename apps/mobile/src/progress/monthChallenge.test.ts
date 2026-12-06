import { describe, expect, it } from "vitest";
import { monthChallenge } from "@/progress/monthChallenge";

const NOW = new Date(2026, 11, 5, 18); // 5 décembre 2026
const H = "h1";
const s = (d: number, activityType = "dressage", completed = true, horseId = H) => ({ horseId, date: new Date(2026, 11, d), completed, activityType });

describe("monthChallenge", () => {
  it("31 jours en décembre, le futur n'est pas un échec", () => {
    const c = monthChallenge({ horseId: H, sessions: [], appointments: [], journal: [], now: NOW });
    expect(c.days).toHaveLength(31);
    expect(c.days.slice(0, 5)).toEqual(["empty", "empty", "empty", "empty", "empty"]);
    expect(c.days[5]).toBe("future");
    expect(c.count).toBe(0);
    expect(c.done).toBe(false);
    expect(c.daysLeft).toBe(27);
  });

  it("séance, repos, soin et souvenir comptent ; le repos vaut une séance", () => {
    const c = monthChallenge({
      horseId: H,
      sessions: [s(1), s(2, "repos"), s(3, "cso", false)],
      appointments: [{ horseId: H, date: new Date(2026, 11, 4, 9), type: "marechal" }],
      journal: [{ horseId: H, date: new Date(2026, 11, 5) }],
      now: NOW,
    });
    expect(c.days.slice(0, 5)).toEqual(["active", "rest", "empty", "active", "active"]);
    expect(c.count).toBe(4);
  });

  it("ignore les autres chevaux ; paliers bronze 4, argent 8, or 12, la cible est toujours le suivant", () => {
    const sessions = Array.from({ length: 8 }, (_, i) => s(i + 1, "dressage", true, i < 7 ? H : "autre"));
    const c = monthChallenge({ horseId: H, sessions, appointments: [], journal: [], now: new Date(2026, 11, 20) });
    expect(c.count).toBe(7);
    expect(c).toMatchObject({ tier: 1, target: 8, remaining: 1, done: false });
    const d = monthChallenge({ horseId: H, sessions: [...sessions, s(9)], appointments: [], journal: [], now: new Date(2026, 11, 20) });
    expect(d).toMatchObject({ count: 8, tier: 2, target: 12, remaining: 4, done: false });
    const all = Array.from({ length: 12 }, (_, i) => s(i + 1));
    expect(monthChallenge({ horseId: H, sessions: all, appointments: [], journal: [], now: new Date(2026, 11, 20) })).toMatchObject({
      tier: 3,
      target: 12,
      remaining: 0,
      done: true,
    });
  });

  it("début de mois : le premier palier est à 4 jours, pas 8", () => {
    const c = monthChallenge({ horseId: H, sessions: [s(1)], appointments: [], journal: [], now: new Date(2026, 11, 1, 20) });
    expect(c).toMatchObject({ count: 1, tier: 0, target: 4, remaining: 3 });
  });
});
