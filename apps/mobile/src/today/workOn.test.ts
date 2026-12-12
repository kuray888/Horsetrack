import { describe, expect, it } from "vitest";
import { focusForWorkOn, withWorkOn, workOnForFocus, workOnOf } from "@/today/workOn";

const now = new Date(2026, 11, 12, 10);

describe("Ce qui a coincé", () => {
  it("garde le plus récent, 6 semaines au plus", () => {
    let map = withWorkOn({}, "h1", "transitions", new Date(2026, 10, 1));
    map = withWorkOn(map, "h1", "galop", new Date(2026, 11, 10));
    expect(workOnOf(map, "h1", now)).toBe("galop");
    expect(workOnOf(withWorkOn({}, "h1", "galop", new Date(2026, 9, 1)), "h1", now)).toBeNull();
    expect(workOnOf(map, "h2", now)).toBeNull();
  });

  it("« Rien de spécial » efface, une valeur inconnue est ignorée", () => {
    const map = withWorkOn(withWorkOn({}, "h1", "galop", now), "h1", null, now);
    expect(workOnOf(map, "h1", now)).toBeNull();
    expect(workOnOf({ h1: { day: "2026-12-11", skill: "voler" as never } }, "h1", now)).toBeNull();
    expect(workOnOf(null, "h1", now)).toBeNull();
  });

  it("ne propose une compétence que pour un axe qui la travaille", () => {
    expect(workOnForFocus("transitions", "flat")).toBe("transitions");
    expect(workOnForFocus("transitions", "obstacles")).toBeNull();
    expect(focusForWorkOn("abords", ["flat", "obstacles"])).toBe("obstacles");
    expect(focusForWorkOn("abords", ["flat"])).toBeNull();
    expect(focusForWorkOn("confiance", ["flat", "outdoor", "groundwork"])).toBe("outdoor");
  });
});
