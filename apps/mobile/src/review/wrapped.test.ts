import { describe, expect, it } from "vitest";
import { photoOfTheYear, stepSlide, wrappedSlides, yearBudget } from "@/review/wrapped";
import type { YearReview } from "@/review/yearReview";

const d = (y: number, m: number, day: number) => new Date(y, m, day, 10);
const now = d(2026, 11, 20);

const review = (patch: Partial<YearReview> = {}): YearReview => ({
  year: 2026,
  sessions: 40,
  hours: 38,
  km: 120,
  favoriteActivity: "dressage",
  busiestMonth: 4,
  bestStreakWeeks: 6,
  shows: 2,
  showResults: ["2e"],
  care: 9,
  memories: 12,
  photos: 5,
  ...patch,
});

describe("wrappedSlides", () => {
  it("année complète : tous les écrans, couverture en premier et fin en dernier", () => {
    const ids = wrappedSlides({
      review: review(),
      previous: review({ year: 2025, sessions: 30, hours: 25 }),
      photo: { uri: "file:///p.jpg", fromJournal: true },
      budget: { total: 4200, top: [{ category: "pension", amount: 3600 }] },
    }).map((s) => s.id);
    expect(ids).toEqual(["cover", "rides", "distance", "month", "streak", "photo", "care", "budget", "compare", "end"]);
  });

  it("jamais d'écran à zéro", () => {
    const ids = wrappedSlides({
      review: review({ km: 0, bestStreakWeeks: 1, care: 0, shows: 0 }),
      previous: null,
      photo: null,
      budget: { total: 0, top: [] },
    }).map((s) => s.id);
    expect(ids).toEqual(["cover", "rides", "month", "end"]);
  });

  it("compare seulement si l'année d'avant a des séances et que c'est mieux", () => {
    const base = { review: review({ sessions: 40, hours: 38 }), photo: null, budget: null };
    const has = (prev: YearReview | null) => wrappedSlides({ ...base, previous: prev }).some((s) => s.id === "compare");
    expect(has(null)).toBe(false);
    expect(has(review({ year: 2025, sessions: 0 }))).toBe(false);
    expect(has(review({ year: 2025, sessions: 40 }))).toBe(false);
    expect(has(review({ year: 2025, sessions: 55 }))).toBe(false);
    const slide = wrappedSlides({ ...base, previous: review({ year: 2025, sessions: 30, hours: 40 }) }).find((s) => s.id === "compare");
    expect(slide).toMatchObject({ previousYear: 2025, moreSessions: 10, moreHours: 0 });
  });

  it("sans droit sur les dépenses (budget null) : pas d'écran budget", () => {
    const ids = wrappedSlides({ review: review(), previous: null, photo: null, budget: null }).map((s) => s.id);
    expect(ids).not.toContain("budget");
  });
});

describe("photoOfTheYear", () => {
  const j = (m: number, day: number, mood: string | null, photoUri: string | null = `file:///${m}-${day}.jpg`, horseId = "h1") => ({
    horseId,
    date: d(2026, m, day),
    photoUri,
    mood,
  });

  it("préfère la photo heureuse la plus récente", () => {
    const pick = photoOfTheYear("h1", [j(2, 1, "great"), j(5, 1, "good"), j(8, 1, "hard")], 2026, null, now);
    expect(pick).toEqual({ uri: "file:///5-1.jpg", fromJournal: true });
  });

  it("sinon la plus récente, sinon la photo du cheval", () => {
    expect(photoOfTheYear("h1", [j(2, 1, "okay"), j(6, 1, "hard")], 2026, null, now)?.uri).toBe("file:///6-1.jpg");
    expect(photoOfTheYear("h1", [j(2, 1, "great", null), j(2, 1, "great", "file:///x.jpg", "h2")], 2026, "https://h.jpg", now)).toEqual({
      uri: "https://h.jpg",
      fromJournal: false,
    });
    expect(photoOfTheYear("h1", [], 2026, null, now)).toBeNull();
  });

  it("ignore les autres années", () => {
    const old = { horseId: "h1", date: d(2025, 5, 1), photoUri: "file:///old.jpg", mood: "great" };
    expect(photoOfTheYear("h1", [old], 2026, null, now)).toBeNull();
  });
});

describe("yearBudget", () => {
  it("additionne en centimes et garde les 3 premiers postes", () => {
    const e = (category: string, amount: number, horseId = "h1", y = 2026) => ({
      horseId,
      date: d(y, 3, 1),
      amount,
      category: category as never,
    });
    const b = yearBudget(
      "h1",
      [e("pension", 300.1), e("pension", 300.2), e("marechal", 90), e("veto", 120), e("materiel", 10), e("veto", 999, "h2"), e("veto", 50, "h1", 2025)],
      2026,
      now
    );
    expect(b.total).toBe(820.3);
    expect(b.top.map((x) => x.category)).toEqual(["pension", "veto", "marechal"]);
    expect(b.top[0].amount).toBe(600.3);
  });
});

describe("stepSlide", () => {
  it("reste dans les bornes", () => {
    expect(stepSlide(0, -1, 5)).toBe(0);
    expect(stepSlide(4, 1, 5)).toBe(4);
    expect(stepSlide(2, 1, 5)).toBe(3);
  });
});
