import { describe, expect, it } from "vitest";
import { figureShowcase } from "./showcase";
import { libraryExercises } from "./exerciseLibrary";
import { figureFor } from "./arenaFigures";

describe("onglet Coach : exercices animés en vitrine", () => {
  it("un exercice par figure, chacun dessinable, jamais deux fois la même figure", () => {
    const list = figureShowcase(libraryExercises(), null);
    const figures = list.map((x) => x.figure);
    expect(list.length).toBeGreaterThanOrEqual(5);
    expect(new Set(figures).size).toBe(figures.length);
    for (const x of list) expect(figureFor(x.exercise)).toBe(x.figure);
  });

  it("préfère les exercices de la discipline du cheval quand il y en a", () => {
    const list = figureShowcase(libraryExercises(), "SHOW_JUMPING");
    const jumping = list.find((x) => x.figure === "poles");
    expect(jumping?.exercise.disciplines.length === 0 || jumping?.exercise.disciplines.includes("SHOW_JUMPING")).toBe(true);
    expect(list.every((x) => x.exercise.disciplines.length === 0 || x.exercise.disciplines.includes("SHOW_JUMPING"))).toBe(true);
  });

  it("au plus `max` exercices", () => {
    const three = figureShowcase(libraryExercises(), null, 3);
    expect(three).toHaveLength(3);
    expect(three[0].figure).toBe("serpentine");
  });

  it("les figures les plus parlantes d'abord, la piste seule en dernier", () => {
    const figures = figureShowcase(libraryExercises(), null).map((x) => x.figure);
    expect(figures[0]).toBe("serpentine");
    expect(figures.indexOf("track")).toBe(figures.length - 1);
  });
});
