import { describe, expect, it } from "vitest";
import { comparisonPair, gapLabel, photoTimeline } from "./photoTimeline";

const e = (id: string, date: Date, patch: object = {}) => ({ id, horseId: "h1", date, photoUri: `file://${id}.jpg`, ...patch });

describe("photoTimeline (évolution en photos d'un cheval)", () => {
  const entries = [
    e("a", new Date(2026, 5, 3)),
    e("b", new Date(2026, 10, 20)),
    e("c", new Date(2026, 10, 2)),
    e("x", new Date(2026, 10, 5), { photoUri: null }),
    e("y", new Date(2026, 10, 6), { horseId: "h2" }),
  ];

  it("garde les photos du cheval, de la plus récente à la plus ancienne, rangées par mois", () => {
    const t = photoTimeline("h1", entries);
    expect(t.photos.map((p) => p.id)).toEqual(["b", "c", "a"]);
    expect(t.months.map((m) => [m.key, m.photos.map((p) => p.id)])).toEqual([
      ["2026-11", ["b", "c"]],
      ["2026-06", ["a"]],
    ]);
  });

  it("rien sans photo", () => {
    expect(photoTimeline("h1", []).photos).toEqual([]);
  });
});

describe("comparisonPair", () => {
  const t = photoTimeline("h1", [e("a", new Date(2026, 5, 3)), e("b", new Date(2026, 10, 20)), e("c", new Date(2026, 8, 1))]);

  it("compare par défaut la plus ancienne à la plus récente", () => {
    const p = comparisonPair(t.photos, null)!;
    expect([p.before.id, p.after.id]).toEqual(["a", "b"]);
  });

  it("une photo choisie devient « avant », toujours face à la plus récente", () => {
    const p = comparisonPair(t.photos, "c")!;
    expect([p.before.id, p.after.id]).toEqual(["c", "b"]);
  });

  it("choisir la plus récente revient à la comparaison par défaut ; un choix disparu aussi", () => {
    expect(comparisonPair(t.photos, "b")!.before.id).toBe("a");
    expect(comparisonPair(t.photos, "zz")!.before.id).toBe("a");
  });

  it("pas de comparaison avec moins de deux photos", () => {
    expect(comparisonPair(t.photos.slice(0, 1), null)).toBeNull();
  });
});

describe("gapLabel", () => {
  it("dit l'écart en jours, en mois, puis en ans", () => {
    expect(gapLabel(new Date(2026, 10, 1), new Date(2026, 10, 1))).toBe("Le même jour");
    expect(gapLabel(new Date(2026, 10, 1), new Date(2026, 10, 12))).toBe("11 jours d'écart");
    expect(gapLabel(new Date(2026, 5, 3), new Date(2026, 10, 20))).toBe("5 mois d'écart");
    expect(gapLabel(new Date(2025, 0, 3), new Date(2026, 10, 20))).toBe("1 an et 10 mois d'écart");
    expect(gapLabel(new Date(2024, 10, 20), new Date(2026, 10, 20))).toBe("2 ans d'écart");
  });
});
