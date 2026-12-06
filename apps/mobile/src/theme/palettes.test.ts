import { describe, it, expect } from "vitest";
import { DARK_PALETTES, PALETTES, THEME_ORDER, cssVarsForTheme, linkColorFor, onStatusColorFor, statusColorsFor } from "./palettes";

function luminance(hex: string): number {
  const c = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Couleur `fg` à l'opacité `alpha` posée sur `bg` (classes bg-success/15…). */
function over(fg: string, bg: string, alpha: number): string {
  const ch = (h: string, i: number) => parseInt(h.replace("#", "").slice(i, i + 2), 16);
  return "#" + [0, 2, 4].map((i) => Math.round(ch(fg, i) * alpha + ch(bg, i) * (1 - alpha)).toString(16).padStart(2, "0")).join("");
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("palettes", () => {
  for (const [mode, palettes] of [["clair", PALETTES], ["sombre", DARK_PALETTES]] as const) {
    for (const id of THEME_ORDER) {
      it(`${id} (${mode}) reste lisible`, () => {
        const p = palettes[id];
        // Texte courant : AA (4,5:1) sur le fond et sur les cartes.
        expect(contrast(p.text, p.background)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.text, p.surface)).toBeGreaterThanOrEqual(4.5);
        // Libellés secondaires : AA aussi.
        expect(contrast(p.textMuted, p.background)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.textMuted, p.surface)).toBeGreaterThanOrEqual(4.5);
        // Texte blanc sur bouton principal : AA en clair ; en sombre, primary
        // sert aussi de texte sur carte, les deux sont équilibrés vers 4:1.
        const min = mode === "clair" ? 4.5 : 3.9;
        expect(contrast(p.textOnPrimary, p.primary)).toBeGreaterThanOrEqual(min);
        if (mode === "sombre") expect(contrast(p.primary, p.surface)).toBeGreaterThanOrEqual(min);
        // Liens et petit texte d'action (text-link) : AA sur le fond et sur
        // les cartes — text-accent n'y arrivait pas en clair (2,5 à 4,4:1).
        const link = linkColorFor(p, mode === "clair" ? "light" : "dark");
        expect(contrast(link, p.background)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(link, p.surface)).toBeGreaterThanOrEqual(4.5);
        // Badges : texte d'état sur son fond /15.
        const status = statusColorsFor(mode === "clair" ? "light" : "dark");
        for (const c of Object.values(status)) {
          expect(contrast(c, over(c, p.surface, 0.15))).toBeGreaterThanOrEqual(mode === "clair" ? 4.5 : 4.3);
        }
      });
    }
  }

  // Coche d'une séance faite (bg-success), libellé « Supprimer » du balayage
  // (fond danger) : en sombre, les couleurs d'état sont claires et le blanc
  // n'y faisait plus que 2,9:1.
  for (const scheme of ["light", "dark"] as const) {
    it(`le texte posé sur une couleur d'état reste lisible (${scheme})`, () => {
      const on = onStatusColorFor(scheme);
      for (const c of Object.values(statusColorsFor(scheme))) {
        expect(contrast(on, c)).toBeGreaterThanOrEqual(4.5);
      }
      expect(cssVarsForTheme("marine", scheme)["--color-text-on-status"]).toBeDefined();
    });
  }

  it("le mode sombre a une vraie surface sombre", () => {
    for (const id of THEME_ORDER) expect(luminance(DARK_PALETTES[id].surface)).toBeLessThan(0.05);
  });

  it("produit les variables CSS du mode demandé", () => {
    expect(cssVarsForTheme("marine", "dark")["--color-background"]).toBe("14, 22, 33");
    expect(cssVarsForTheme("marine")["--color-background"]).toBe("231, 236, 239");
  });
});

describe("carte nuit du cheval vivant", () => {
  it("texte, texte secondaire et liens lisibles (AA) sur le fond nuit", async () => {
    const { colors } = await import("./tokens.cjs");
    expect(contrast(colors.onNight, colors.night)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.onNightMuted, colors.night)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.nightAccent, colors.night)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("Indigo Lin (charte de la 1.4.0)", () => {
  it("est la palette par défaut et la première proposée", async () => {
    const { DEFAULT_THEME } = await import("./palettes");
    expect(DEFAULT_THEME).toBe("indigo-lin");
    expect(THEME_ORDER[0]).toBe("indigo-lin");
  });

  it("en sombre, le lien garde la couleur des actions (pervenche lisible) ; les autres palettes gardent l'accent", () => {
    expect(linkColorFor(DARK_PALETTES["indigo-lin"], "dark")).toBe(DARK_PALETTES["indigo-lin"].primary);
    expect(linkColorFor(DARK_PALETTES.marine, "dark")).toBe(DARK_PALETTES.marine.accent);
  });

  it("le texte d'accent (terracotta) reste lisible sur le lin et les cartes", () => {
    const p = PALETTES["indigo-lin"];
    expect(contrast(p.accent, p.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.accent, p.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("les couleurs de catégorie existent en clair et en sombre", () => {
    expect(cssVarsForTheme("indigo-lin", "light")["--color-cat-seance"]).toBe("94, 158, 110");
    expect(cssVarsForTheme("indigo-lin", "dark")["--color-cat-journal"]).toBe("237, 196, 94");
  });
});
