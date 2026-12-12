import { describe, expect, it } from "vitest";
import { buildConstraints } from "./constraints";
import { buildCoachFacts } from "./facts";
import { baseContext, EVAL_NOW } from "./eval/scenarios";
import { buildProgram } from "./program";

const born = (age: number | null) =>
  buildConstraints(buildCoachFacts(baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING", birthYear: age === null ? null : EVAL_NOW.getFullYear() - age })));

describe("âge du cheval : un jeune se construit, un âgé se ménage", () => {
  it("3 ans : 20 min, tout en douceur, ni obstacle ni côte", () => {
    const c = born(3);
    expect(c.maxDurationMin).toBeLessThanOrEqual(20);
    expect(c.maxIntensity).toBe("LOW");
    expect(c.allowedTypes).not.toContain("OBSTACLE");
    expect(c.allowedTypes).not.toContain("RENFORCEMENT");
    expect(c.rules.some((r) => r.code === "young_3")).toBe(true);
  });
  it("4 ans : 30 min, l'obstacle reste permis (cycles jeunes chevaux) ; 5 ans : 45 min, sans séance soutenue", () => {
    const four = born(4);
    expect(four.maxDurationMin).toBeLessThanOrEqual(30);
    expect(four.maxIntensity).not.toBe("HIGH");
    expect(four.allowedTypes).toContain("OBSTACLE");
    const five = born(5);
    expect(five.maxDurationMin).toBeLessThanOrEqual(45);
    expect(five.maxIntensity).not.toBe("HIGH");
    expect(five.allowedTypes).toContain("OBSTACLE");
  });
  it("20 ans : 45 min, sans séance soutenue ; 25 ans : pas d'obstacle", () => {
    expect(born(20).maxDurationMin).toBeLessThanOrEqual(45);
    expect(born(20).maxIntensity).not.toBe("HIGH");
    expect(born(25).maxDurationMin).toBeLessThanOrEqual(40);
    expect(born(25).allowedTypes).not.toContain("OBSTACLE");
  });
  it("entre 6 et 19 ans, ou sans année de naissance : aucune règle d'âge", () => {
    for (const age of [6, 12, 19, null]) expect(born(age).rules.some((r) => /^(young|senior)_/.test(r.code))).toBe(false);
  });

  it("de bout en bout : chaque séance d'un programme respecte la limite d'âge, et le jeune cheval travaille quand même", () => {
    const cases = [
      { age: 3, max: 20, banned: ["OBSTACLE", "RENFORCEMENT"] },
      { age: 4, max: 30, banned: [] as string[] },
      { age: 25, max: 40, banned: ["OBSTACLE"] },
    ];
    for (const { age, max, banned } of cases) {
      const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING", birthYear: EVAL_NOW.getFullYear() - age });
      for (const req of [
        { kind: "fitness" as const, weeks: 6, availability: { weekdays: [2, 4, 6], minutes: 60, target: 3 } },
        { kind: "focus" as const, focus: "obstacles" as const, weeks: 6, availability: { weekdays: [2, 4, 6], minutes: 60, target: 3 } },
      ]) {
        const p = buildProgram(ctx, req);
        if (p.status !== "ok") throw new Error("programme attendu");
        for (const w of p.weeks) {
          const s = w.days.filter((d) => d.kind === "session");
          expect(s.length, `${age} ans, ${req.kind}`).toBeGreaterThan(0);
          for (const d of s) {
            if (d.kind !== "session") continue;
            expect(d.suggestion.durationMin).toBeLessThanOrEqual(max);
            expect(banned).not.toContain(d.suggestion.sessionType);
          }
        }
      }
    }
  });
});
