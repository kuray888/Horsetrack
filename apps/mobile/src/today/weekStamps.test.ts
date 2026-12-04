import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));
vi.mock("@/theme/colors", () => ({ colors: { accent: "#d96b43" } }));

import { weekStampEntries } from "./weekStamps";

describe("tampons « semaine complète » du Carnet de vie", () => {
  it("date chaque tampon du dimanche soir de sa semaine", () => {
    const [e] = weekStampEntries([{ weekKey: "2026-11-23", target: 3 }], new Date(2026, 11, 3));
    expect(e.id).toBe("week-2026-11-23");
    expect(e.date).toEqual(new Date(2026, 10, 29, 23, 59));
    expect(e.title).toBe("Semaine complète");
    expect(e.subtitle).toBe("Bouger 3 jours, soigner, un moment à deux");
  });

  it("n'affiche la semaine en cours qu'une fois finie (le lundi)", () => {
    const stamps = [{ weekKey: "2026-11-30", target: 2 }];
    expect(weekStampEntries(stamps, new Date(2026, 11, 6, 22))).toEqual([]);
    expect(weekStampEntries(stamps, new Date(2026, 11, 7, 8))).toHaveLength(1);
  });

  it("ignore une clé illisible", () => {
    expect(weekStampEntries([{ weekKey: "n'importe quoi", target: 3 }], new Date())).toEqual([]);
  });

  it("accorde « jour » au singulier", () => {
    expect(weekStampEntries([{ weekKey: "2026-11-23", target: 1 }], new Date(2026, 11, 3))[0].subtitle).toBe(
      "Bouger 1 jour, soigner, un moment à deux"
    );
  });
});
