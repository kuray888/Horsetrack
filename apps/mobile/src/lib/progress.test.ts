import { describe, it, expect } from "vitest";
import {
  previousMonthRecap,
  recapLines,
  recapShareText,
  sessionDoneMessage,
  shouldShowMonthlyRecap,
  weekProgress,
  weekStart,
  weeklyStreak,
  streakSummary,
  STREAK_RULES,
} from "./progress";

const s = (date: Date, completed = true, durationMinutes: number | null = 45, horseId = "h1") => ({
  horseId,
  date,
  completed,
  durationMinutes,
});

describe("weekStart", () => {
  it("renvoie le lundi 00:00", () => {
    const d = weekStart(new Date(2026, 8, 27, 15)); // dimanche 27 sept.
    expect(d.getDate()).toBe(21);
    expect(d.getHours()).toBe(0);
  });
});

describe("weeklyStreak", () => {
  const now = new Date(2026, 8, 25, 12); // vendredi

  it("compte les semaines consécutives avec au moins une séance faite", () => {
    const sessions = [s(new Date(2026, 8, 22)), s(new Date(2026, 8, 16)), s(new Date(2026, 8, 9))];
    expect(weeklyStreak(sessions, "h1", now)).toBe(3);
  });

  it("ne casse pas la série si la semaine en cours n'a pas encore de séance", () => {
    const sessions = [s(new Date(2026, 8, 16)), s(new Date(2026, 8, 9))];
    expect(weeklyStreak(sessions, "h1", now)).toBe(2);
  });

  it("s'arrête au premier trou, ignore les séances non faites, futures ou d'un autre cheval", () => {
    const sessions = [
      s(new Date(2026, 8, 22)),
      s(new Date(2026, 8, 2)),
      s(new Date(2026, 8, 15), false),
      s(new Date(2026, 8, 16), true, 30, "h2"),
      s(new Date(2026, 8, 29)),
    ];
    expect(weeklyStreak(sessions, "h1", now)).toBe(1);
  });

  it("traverse un changement d'heure sans se tromper de semaine", () => {
    const n = new Date(2026, 10, 4, 12);
    const sessions = [s(new Date(2026, 10, 3)), s(new Date(2026, 9, 27)), s(new Date(2026, 9, 20))];
    expect(weeklyStreak(sessions, "h1", n)).toBe(3);
  });
});

describe("streakSummary : tout ce qu'on fait pour le cheval, fer porte-bonheur", () => {
  // Lundi 2 novembre 2026, midi : semaine en cours = 2 nov.
  const now = new Date(2026, 10, 4, 12);
  const monday = (weeksAgo: number) => new Date(2026, 10, 2 - weeksAgo * 7, 10);
  const care = (date: Date, type = "marechal", horseId = "h1") => ({ horseId, date, type });

  it("un soin ou un souvenir compte autant qu'une séance", () => {
    const r = streakSummary({
      horseId: "h1",
      sessions: [s(monday(0))],
      appointments: [care(monday(1)), care(monday(2), "concours")],
      journal: [{ horseId: "h1", date: monday(2) }],
      now,
    });
    expect(r.current).toBe(3);
  });

  it("une semaine vide isolée est sauvée par un fer porte-bonheur", () => {
    const r = streakSummary({ horseId: "h1", sessions: [s(monday(0)), s(monday(2)), s(monday(3)), s(monday(4))], now });
    expect(r).toEqual({ current: 5, best: 5, jokersInCurrent: 1, jokerHolding: false });
  });

  it("deux semaines vides de suite arrêtent la série", () => {
    const r = streakSummary({ horseId: "h1", sessions: [s(monday(0)), s(monday(3)), s(monday(4)), s(monday(5))], now });
    expect(r.current).toBe(1);
    expect(r.best).toBe(3);
  });

  it("un fer seulement après 3 semaines actives", () => {
    expect(STREAK_RULES.activeWeeksBeforeJoker).toBe(3);
    // Trous aux semaines -1 et -3 : la semaine -1 n'a qu'une semaine active avant elle.
    const r = streakSummary({ horseId: "h1", sessions: [s(monday(0)), s(monday(2)), s(monday(4)), s(monday(5)), s(monday(6))], now });
    expect(r.current).toBe(1);
    expect(r.best).toBe(5);
    // Trous espacés de 4 semaines : deux fers.
    const r2 = streakSummary({
      horseId: "h1",
      sessions: [0, 2, 3, 4, 5, 7, 8, 9].map((w) => s(monday(w))),
      now,
    });
    expect(r2.current).toBe(10);
    expect(r2.jokersInCurrent).toBe(2);
  });

  it("ajouter une donnée ne raccourcit jamais une série", () => {
    const base = [0, 1, 2, 3, 5, 6, 7];
    const before = streakSummary({ horseId: "h1", sessions: base.map((w) => s(monday(w))), now });
    expect(before.current).toBe(8);
    for (let extra = 0; extra <= 12; extra++) {
      const after = streakSummary({ horseId: "h1", sessions: [...base, extra].map((w) => s(monday(w))), now });
      expect(after.current).toBeGreaterThanOrEqual(before.current);
      expect(after.best).toBeGreaterThanOrEqual(before.best);
    }
  });

  it("la semaine dernière vide est sauvée tant que la semaine en cours n'est pas finie", () => {
    const r = streakSummary({ horseId: "h1", sessions: [s(monday(2)), s(monday(3)), s(monday(4))], now });
    expect(r.current).toBe(4);
    expect(r.jokersInCurrent).toBe(1);
    // Le fer tient la série : c'est le moment de le dire.
    expect(r.jokerHolding).toBe(true);
    // Une séance cette semaine : la série est gardée, plus rien à dire.
    const kept = streakSummary({ horseId: "h1", sessions: [s(monday(0)), s(monday(2)), s(monday(3)), s(monday(4))], now });
    expect(kept.jokerHolding).toBe(false);
  });

  it("ignore les soins futurs et ceux d'un autre cheval", () => {
    const r = streakSummary({
      horseId: "h1",
      sessions: [],
      appointments: [care(new Date(2026, 10, 20)), care(monday(1), "veto", "h2")],
      now,
    });
    expect(r).toEqual({ current: 0, best: 0, jokersInCurrent: 0, jokerHolding: false });
  });

  it("traverse le changement d'heure (25 octobre 2026)", () => {
    const r = streakSummary({ horseId: "h1", sessions: [monday(0), monday(1), monday(2)].map((d) => s(d)), now });
    expect(r.current).toBe(3);
  });
});

describe("bilan du mois", () => {
  const now = new Date(2026, 9, 3); // 3 octobre
  const sessions = [s(new Date(2026, 8, 3), true, 60), s(new Date(2026, 8, 10), true, 45), s(new Date(2026, 8, 12), false), s(new Date(2026, 9, 1))];
  const appts = [
    { horseId: "h1", date: new Date(2026, 8, 20), type: "concours" },
    { horseId: "h1", date: new Date(2026, 8, 5), type: "marechal" },
    { horseId: "h1", date: new Date(2026, 8, 6), type: "autre" },
  ];

  it("résume le mois précédent", () => {
    const recap = previousMonthRecap(sessions, appts, "h1", now);
    expect(recap).toEqual({ month: 8, year: 2026, sessionsDone: 2, totalMinutes: 105, competitions: 1, healthCare: 1 });
    expect(recapLines(recap)).toEqual(["2 séances (1 h 45)", "1 concours", "1 soin suivi"]);
  });

  it("gère le passage d'année", () => {
    const recap = previousMonthRecap([s(new Date(2025, 11, 20))], [], "h1", new Date(2026, 0, 2));
    expect(recap.month).toBe(11);
    expect(recap.year).toBe(2025);
    expect(recap.sessionsDone).toBe(1);
  });

  it("ne s'affiche que la première semaine du mois, et s'il y a quelque chose à dire", () => {
    const recap = previousMonthRecap(sessions, appts, "h1", now);
    expect(shouldShowMonthlyRecap(recap, now)).toBe(true);
    expect(shouldShowMonthlyRecap(recap, new Date(2026, 9, 12))).toBe(false);
    const empty = previousMonthRecap([], [], "h1", now);
    expect(shouldShowMonthlyRecap(empty, now)).toBe(false);
  });

  it("produit un texte partageable avec le lien", () => {
    const recap = previousMonthRecap(sessions, appts, "h1", now);
    const text = recapShareText(recap, "Tornado", "https://exemple.fr/telecharger");
    expect(text.startsWith("Septembre avec Tornado")).toBe(true);
    expect(text).toContain("https://exemple.fr/telecharger");
  });
});

describe("weekProgress / sessionDoneMessage", () => {
  const thursday = new Date(2026, 8, 24, 10);

  it("compte les séances de la semaine du cheval, et elles seules", () => {
    const sessions = [
      s(new Date(2026, 8, 21), true),
      s(new Date(2026, 8, 24), true),
      s(new Date(2026, 8, 26), false),
      s(new Date(2026, 8, 20), true), // dimanche précédent : autre semaine
      s(new Date(2026, 8, 22), true, 45, "h2"), // autre cheval
    ];
    expect(weekProgress(sessions, "h1", thursday)).toEqual({ done: 2, total: 3 });
  });

  it("fête la semaine bouclée, sinon donne la progression", () => {
    expect(sessionDoneMessage({ done: 3, total: 3 })).toEqual({
      text: "Semaine bouclée : 3 séances sur 3, bravo !",
      weekComplete: true,
    });
    expect(sessionDoneMessage({ done: 2, total: 3 }).text).toBe("Séance faite · 2/3 cette semaine.");
    expect(sessionDoneMessage({ done: 1, total: 1 })).toEqual({ text: "Séance faite.", weekComplete: false });
  });
});
