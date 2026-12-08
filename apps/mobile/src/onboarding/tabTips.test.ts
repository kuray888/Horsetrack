import { describe, expect, it } from "vitest";
import { shouldShowTabTip, TAB_TIPS } from "./tabTips";

describe("bulles d'aide des onglets (une fois chacune)", () => {
  it("chaque onglet a sa phrase", () => {
    expect(Object.keys(TAB_TIPS).sort()).toEqual(["chevaux", "journal", "planning", "profile", "today"]);
  });

  it("montrée tant qu'elle n'a pas été fermée, jamais avant la fin de la lecture", () => {
    expect(shouldShowTabTip({ loaded: false, enabled: true, seen: [] }, "planning")).toBe(false);
    expect(shouldShowTabTip({ loaded: true, enabled: true, seen: [] }, "planning")).toBe(true);
    expect(shouldShowTabTip({ loaded: true, enabled: true, seen: ["planning"] }, "planning")).toBe(false);
  });

  it("seulement pour un compte qui vient de finir l'onboarding : jamais une avalanche après la mise à jour", () => {
    expect(shouldShowTabTip({ loaded: true, enabled: false, seen: [] }, "planning")).toBe(false);
  });
});
