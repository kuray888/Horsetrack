import { describe, expect, it } from "vitest";
import { completedWeeks, latchNeeds, latchedFor, setTarget, targetFor, type WeekNeedsState } from "./weekNeedsState";

const empty: WeekNeedsState = { targets: {}, weeks: {} };

describe("objectif de la semaine", () => {
  it("prend la valeur par défaut tant que rien n'est réglé, puis la valeur réglée (bornée)", () => {
    expect(targetFor(empty, "h1", 3)).toBe(3);
    const s = setTarget(empty, "h1", 9);
    expect(targetFor(s, "h1", 3)).toBe(7);
    expect(targetFor(s, "h2", 2)).toBe(2);
  });
});

describe("verrous de la semaine", () => {
  it("ajoute les besoins remplis sans en retirer, et renvoie le même objet si rien ne change", () => {
    const a = latchNeeds(empty, "h1", "2026-11-30", ["bouger"], 3);
    const b = latchNeeds(a, "h1", "2026-11-30", ["moment"], 3);
    expect([...latchedFor(b, "h1", "2026-11-30")].sort()).toEqual(["bouger", "moment"]);
    expect(latchNeeds(b, "h1", "2026-11-30", ["bouger"], 3)).toBe(b);
    expect(latchNeeds(b, "h1", "2026-11-30", [], 3)).toBe(b);
  });

  it("ne mélange ni les semaines ni les chevaux", () => {
    const s = latchNeeds(empty, "h1", "2026-11-30", ["bouger"], 3);
    expect(latchedFor(s, "h1", "2026-12-07").size).toBe(0);
    expect(latchedFor(s, "h2", "2026-11-30").size).toBe(0);
  });

  it("garde au plus 60 semaines par cheval", () => {
    let s = empty;
    for (let i = 0; i < 70; i++) s = latchNeeds(s, "h1", `2026-${String(i).padStart(3, "0")}`, ["bouger"], 3);
    expect(Object.keys(s.weeks.h1)).toHaveLength(60);
    expect(s.weeks.h1["2026-069"]).toBeDefined();
  });
});

describe("semaines complètes (tampons)", () => {
  it("liste les semaines aux 3 besoins remplis, de la plus récente à la plus ancienne", () => {
    let s = latchNeeds(empty, "h1", "2026-11-16", ["bouger", "soigner", "moment"], 3);
    s = latchNeeds(s, "h1", "2026-11-23", ["bouger", "moment"], 3);
    s = latchNeeds(s, "h1", "2026-11-30", ["bouger", "soigner", "moment"], 4);
    expect(completedWeeks(s, "h1")).toEqual([
      { weekKey: "2026-11-30", target: 4 },
      { weekKey: "2026-11-16", target: 3 },
    ]);
  });

  it("changer l'objectif n'efface pas un tampon déjà gagné", () => {
    const s = setTarget(latchNeeds(empty, "h1", "2026-11-16", ["bouger", "soigner", "moment"], 2), "h1", 6);
    expect(completedWeeks(s, "h1")).toEqual([{ weekKey: "2026-11-16", target: 2 }]);
  });
});
