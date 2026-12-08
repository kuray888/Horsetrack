import { describe, expect, it } from "vitest";
import { shouldShowTabTip, TAB_TIPS } from "./tabTips";

describe("bulles d'aide des onglets (une fois chacune)", () => {
  it("chaque onglet a sa phrase", () => {
    expect(Object.keys(TAB_TIPS).sort()).toEqual(["chevaux", "journal", "planning", "profile", "today"]);
  });

  it("montrée tant qu'elle n'a pas été fermée, jamais avant la fin de la lecture", () => {
    expect(shouldShowTabTip({ loaded: false, seen: [] }, "planning")).toBe(false);
    expect(shouldShowTabTip({ loaded: true, seen: [] }, "planning")).toBe(true);
    expect(shouldShowTabTip({ loaded: true, seen: ["planning"] }, "planning")).toBe(false);
  });
});
