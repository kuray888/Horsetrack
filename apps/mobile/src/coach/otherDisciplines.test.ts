import { describe, expect, it } from "vitest";
import { buildConstraints } from "./constraints";
import { buildCoachFacts } from "./facts";
import { weekPlan } from "./weekPlan";
import { baseContext } from "./eval/scenarios";
import { availabilityFor, withAvailability } from "./availability";

const ALL = { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 4 };
const MONDAY = new Date(2026, 9, 26);

describe("plusieurs disciplines : le coach varie entre elles", () => {
  it("un cheval de loisir qui fait aussi de l'obstacle : le saut devient possible", () => {
    const leisure = buildConstraints(buildCoachFacts(baseContext({ sessions: [] }, { discipline: "LEISURE" })));
    const both = buildConstraints(buildCoachFacts(baseContext({ sessions: [], otherDisciplines: ["SHOW_JUMPING"] }, { discipline: "LEISURE" })));
    expect(leisure.allowedTypes).not.toContain("OBSTACLE");
    expect(both.allowedTypes).toContain("OBSTACLE");
  });
  it("sa semaine mêle les deux : au moins une séance de la seconde discipline", () => {
    const plan = weekPlan(baseContext({ sessions: [], otherDisciplines: ["SHOW_JUMPING"] }, { discipline: "LEISURE" }), { weekStart: MONDAY, availability: ALL });
    if (plan.status !== "ok") throw new Error("plan attendu");
    const types = plan.days.flatMap((d) => (d.kind === "session" ? [d.suggestion.sessionType] : []));
    expect(types.some((t) => t === "OBSTACLE" || t === "BARRES_AU_SOL")).toBe(true);
    expect(types.some((t) => t === "SORTIE_EXTERIEURE" || t === "ASSOUPLISSEMENT")).toBe(true);
  });
  it("gardées avec les jours du cheval, la discipline principale jamais en double", () => {
    let s = withAvailability({}, "h1", { weekdays: [6], minutes: 45, otherDisciplines: ["SHOW_JUMPING", "SHOW_JUMPING"] });
    s = withAvailability(s, "h1", { ...availabilityFor(s, "h1"), minutes: 60 });
    expect(availabilityFor(s, "h1").otherDisciplines).toEqual(["SHOW_JUMPING"]);
  });
});
