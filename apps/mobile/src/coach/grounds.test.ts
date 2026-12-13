import { describe, expect, it } from "vitest";
import { allowedExercises, buildConstraints, missingKit } from "./constraints";
import { buildCoachFacts } from "./facts";
import { weekPlan } from "./weekPlan";
import { baseContext, EVAL_NOW } from "./eval/scenarios";
import { composeExercises } from "./suggestion";
import { exerciseById } from "./exerciseLibrary";
import { DEFAULT_GROUNDS, withAvailability, availabilityFor, hasArena, kitOn, withPlaces } from "./availability";

const jumper = (grounds?: import("./availability").Grounds) =>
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

describe("où il monte, sa taille, ses cavalettis (décision du 2026-12-13)", () => {
  const all = { poles: true, jumps: true, trails: true };
  const frost = [{ date: EVAL_NOW, tempMinC: -4, tempMaxC: 2, code: 0, label: "gel" }];
  it("lieux inconnus : rien ne change", () => {
    const c = buildConstraints(buildCoachFacts(jumper(all)));
    expect(c.rules.some((r) => r.code === "grounds_places")).toBe(false);
  });
  it("seulement un rond de longe : travail à pied et récupération, la règle le dit", () => {
    const g = withPlaces({ ...all }, ["roundPen"]);
    expect(g.trails).toBe(false);
    const c = buildConstraints(buildCoachFacts(baseContext({ sessions: [], grounds: g }, { discipline: "LEISURE" })));
    expect([...c.allowedTypes].sort()).toEqual(["RECUPERATION", "TRAVAIL_A_PIED"].filter((x) => c.allowedTypes.includes(x as never)).sort());
    expect(c.allowedTypes).not.toContain("DRESSAGE_BASICS");
    expect(c.rules.some((r) => r.code === "grounds_places")).toBe(true);
  });
  it("un pré suffit pour le plat", () => {
    const c = buildConstraints(buildCoachFacts(baseContext({ sessions: [], grounds: withPlaces({ ...all }, ["field"]) }, { discipline: "LEISURE" })));
    expect(c.rules.some((r) => r.code === "grounds_places")).toBe(false);
  });
  it("sans carrière ni manège, la taille s'efface", () => {
    const g = withPlaces({ ...all, places: ["arena"], arenaSize: "20x60" }, ["field"]);
    expect(g.arenaSize).toBeNull();
    expect(hasArena(g)).toBe(false);
    expect(hasArena(undefined)).toBe(true);
  });
  it("gel avec un manège : barres et saut restent possibles, seulement pas de sortie", () => {
    const indoor = buildConstraints(buildCoachFacts({ ...jumper(withPlaces({ ...all }, ["indoor", "trails"])), forecast: frost }));
    expect(indoor.allowedTypes).toContain("BARRES_AU_SOL");
    expect(indoor.allowedTypes).not.toContain("SORTIE_EXTERIEURE");
    const outside = buildConstraints(buildCoachFacts({ ...jumper(withPlaces({ ...all }, ["arena", "trails"])), forecast: frost }));
    expect(outside.allowedTypes).not.toContain("BARRES_AU_SOL");
  });
  it("des barres mais pas de cavalettis : aucun exercice de cavalettis, ni du code ni de l'IA", () => {
    const g = { ...all, cavaletti: false };
    expect(kitOn(g, "cavaletti")).toBe(false);
    expect(kitOn(all, "cavaletti")).toBe(true);
    const c = buildConstraints(buildCoachFacts(jumper(g)));
    expect(missingKit(c)).toBe("cavaletti");
    expect(allowedExercises(c).some((e) => exerciseById(e.id)?.needsCavaletti)).toBe(false);
    expect(allowedExercises(c).some((e) => exerciseById(e.id)?.needsPoles)).toBe(true);
    for (const type of ["BARRES_AU_SOL", "OBSTACLE"] as const)
      for (let cycle = 0; cycle < 12; cycle++) {
        const ids = composeExercises(type, cycle, 0, "PRO", "cavaletti");
        expect(ids.some((id) => exerciseById(id)?.needsCavaletti)).toBe(false);
      }
  });
});

describe("rien de coché = on ne sait pas", () => {
  it("tout reste possible, la taille s'efface", () => {
    const g = withPlaces({ poles: true, jumps: true, trails: true, places: ["arena"], arenaSize: "20x40" }, []);
    expect(g.places).toBeUndefined();
    expect(g.arenaSize).toBeUndefined();
    const c = buildConstraints(buildCoachFacts(jumper(g)));
    expect(c.rules.some((r) => r.code === "grounds_places")).toBe(false);
  });
});
