import { describe, expect, it } from "vitest";
import { shouldShowTabTip, shouldShowWelcome, TAB_ORDER, TAB_TIPS, tabAnchor, welcomeSlides } from "./tabTips";

describe("bulles d'aide des onglets (une fois chacune)", () => {
  it("chaque onglet a sa phrase", () => {
    expect(Object.keys(TAB_TIPS).sort()).toEqual(["chevaux", "coaching", "planning", "profile", "today"]);
  });

  it("montrée tant qu'elle n'a pas été fermée, jamais avant la fin de la lecture", () => {
    expect(shouldShowTabTip({ loaded: false, enabled: true, seen: [] }, "planning")).toBe(false);
    expect(shouldShowTabTip({ loaded: true, enabled: true, seen: ["welcome"] }, "planning")).toBe(true);
    expect(shouldShowTabTip({ loaded: true, enabled: true, seen: ["welcome", "planning"] }, "planning")).toBe(false);
  });

  it("seulement pour un compte qui vient de finir l'onboarding : jamais une avalanche après la mise à jour", () => {
    expect(shouldShowTabTip({ loaded: true, enabled: false, seen: [] }, "planning")).toBe(false);
  });
});

describe("visite d'accueil (4 écrans, une fois, à l'arrivée après l'onboarding)", () => {
  it("montrée une fois, seulement pour un compte qui vient de finir l'onboarding", () => {
    expect(shouldShowWelcome({ loaded: true, enabled: true, seen: [] })).toBe(true);
    expect(shouldShowWelcome({ loaded: true, enabled: true, seen: ["welcome"] })).toBe(false);
    expect(shouldShowWelcome({ loaded: true, enabled: false, seen: [] })).toBe(false);
    expect(shouldShowWelcome({ loaded: false, enabled: true, seen: [] })).toBe(false);
  });

  it("4 écrans courts, chacun avec son titre et sa phrase", () => {
    const slides = welcomeSlides("Recette");
    expect(slides).toHaveLength(4);
    expect(slides.every((s) => s.title.length > 0 && s.text.length > 0 && s.text.length <= 160)).toBe(true);
    expect(slides[0].title).toContain("Recette");
  });

  it("la bulle de l'Accueil attend la fin de la visite", () => {
    expect(shouldShowTabTip({ loaded: true, enabled: true, seen: [] }, "today")).toBe(false);
    expect(shouldShowTabTip({ loaded: true, enabled: true, seen: ["welcome"] }, "today")).toBe(true);
  });
});

describe("onglet Coach (Gin) au centre de la barre", () => {
  it("Accueil, Chevaux, Coach, Planning, Profil : le Journal n'est plus un onglet", () => {
    expect(TAB_ORDER).toEqual(["today", "chevaux", "coaching", "planning", "profile"]);
  });
});

describe("visite de Gin : position des onglets", () => {
  it("5 onglets répartis sur la pilule, au-dessus de la zone de sécurité", () => {
    const screen = { width: 402, height: 874 };
    const xs = TAB_ORDER.map((_, i) => tabAnchor(i, screen, 34).x);
    expect(xs).toEqual([57, 129, 201, 273, 345]);
    expect(tabAnchor(0, screen, 34).y).toBe(823);
  });
});
