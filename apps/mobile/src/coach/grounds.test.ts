import { describe, expect, it } from "vitest";
import { buildConstraints } from "./constraints";
import { buildCoachFacts } from "./facts";
import { weekPlan } from "./weekPlan";
import { baseContext } from "./eval/scenarios";
import { DEFAULT_GROUNDS, withAvailability, availabilityFor } from "./availability";

const jumper = (grounds?: { poles: boolean; jumps: boolean; trails: boolean }) =>
  baseContext({ sessions: [], grounds }, { discipline: "SHOW_JUMPING" });

describe("terrain et matériel : le coach ne propose que ce qu'on peut faire", () => {
  it("par défaut, tout est possible (rien ne change pour les comptes existants)", () => {
    const c = buildConstraints(buildCoachFacts(jumper()));
    expect(c.allowedTypes).toEqual(expect.arrayContaining(["BARRES_AU_SOL", "OBSTACLE"]));
  });
  it("sans barres ni obstacles : ni barres au sol ni saut, et la règle le dit", () => {
    const c = buildConstraints(buildCoachFacts(jumper({ poles: false, jumps: false, trails: true })));
    expect(c.allowedTypes).not.toContain("BARRES_AU_SOL");
    expect(c.allowedTypes).not.toContain("OBSTACLE");
    expect(c.rules.some((r) => r.code === "grounds")).toBe(true);
  });
  it("sans chemins pour sortir : pas de sortie extérieure", () => {
    const c = buildConstraints(buildCoachFacts(baseContext({ sessions: [], grounds: { poles: true, jumps: true, trails: false } }, { discipline: "LEISURE" })));
    expect(c.allowedTypes).not.toContain("SORTIE_EXTERIEURE");
  });
  it("toute la semaine en tient compte", () => {
    const plan = weekPlan(jumper({ poles: false, jumps: false, trails: true }), {
      weekStart: new Date(2026, 9, 26),
      availability: { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 4 },
    });
    if (plan.status !== "ok") throw new Error("plan attendu");
    for (const d of plan.days) if (d.kind === "session") expect(["BARRES_AU_SOL", "OBSTACLE"]).not.toContain(d.suggestion.sessionType);
  });
  it("gardé avec les jours du cheval, et jamais perdu quand on change ses jours", () => {
    let s = withAvailability({}, "h1", { weekdays: [6], minutes: 45, grounds: { poles: false, jumps: true, trails: true } });
    s = withAvailability(s, "h1", { ...availabilityFor(s, "h1"), weekdays: [6, 7] });
    expect(availabilityFor(s, "h1").grounds).toEqual({ poles: false, jumps: true, trails: true });
    expect(availabilityFor({}, "h2").grounds ?? DEFAULT_GROUNDS).toEqual(DEFAULT_GROUNDS);
  });
});
