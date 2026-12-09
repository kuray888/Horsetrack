import { describe, expect, it } from "vitest";
import { activeDiscomfort, discomfortLine, withDiscomfort } from "./discomfort";
import { buildConstraints } from "@/coach/constraints";
import { buildCoachFacts } from "@/coach/facts";
import { baseContext } from "@/coach/eval/scenarios";

const day = (d: number) => new Date(2026, 11, d, 10);

describe("gêne localisée (1.4.0)", () => {
  it("dure jusqu'à « C'est passé », 21 jours au plus ; même zone : la date de début reste", () => {
    let m = withDiscomfort({}, "h", "back", day(1));
    m = withDiscomfort(m, "h", "back", day(3));
    expect(activeDiscomfort(m, "h", day(3))).toEqual({ zone: "back", days: 3 });
    expect(activeDiscomfort(m, "h", day(25))).toBeNull();
    expect(activeDiscomfort(withDiscomfort(m, "h", null, day(4)), "h", day(4))).toBeNull();
  });

  it("au-delà de 3 jours, conseille l'avis du vétérinaire", () => {
    expect(discomfortLine("hind_left", 2)).not.toContain("vétérinaire");
    expect(discomfortLine("hind_left", 4)).toContain("vétérinaire");
  });

  it("le coach allège : gêne à un membre, ni saut ni barres ni côte, léger, 30 min au plus", () => {
    const now = new Date(2026, 9, 28, 10);
    const ctx = baseContext({ discomfort: { zone: "front_left", days: 2 } });
    const c = buildConstraints(buildCoachFacts(ctx, now));
    expect(c.maxIntensity).toBe("LOW");
    expect(c.maxDurationMin).toBeLessThanOrEqual(30);
    for (const ty of ["OBSTACLE", "BARRES_AU_SOL", "RENFORCEMENT"] as const) expect(c.allowedTypes).not.toContain(ty);
    expect(c.rules.some((r) => r.code === "discomfort")).toBe(true);
  });

  it("gêne au dos : ni saut ni côte, séance légère", () => {
    const now = new Date(2026, 9, 28, 10);
    const c = buildConstraints(buildCoachFacts(baseContext({ discomfort: { zone: "back", days: 1 } }), now));
    expect(c.allowedTypes).not.toContain("OBSTACLE");
    expect(c.allowedTypes).not.toContain("RENFORCEMENT");
    expect(c.maxIntensity).toBe("LOW");
  });
});
