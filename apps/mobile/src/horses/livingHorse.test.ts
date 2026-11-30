import { describe, expect, it } from "vitest";
import { coatArt, horseMood, neoCoatArt } from "./livingHorse";

const now = new Date(2026, 11, 10, 12); // jeudi 10 décembre 2026
const day = (offset: number) => new Date(2026, 11, 10 + offset, 9);
const session = (offset: number, activityType = "plat") => ({
  horseId: "h1",
  date: day(offset),
  completed: true,
  activityType,
  durationMinutes: 45,
});
const base = { horseId: "h1", horseCreatedAt: day(-60), sessions: [], appointments: [], journal: [], now };

describe("horseMood", () => {
  it("content après une séance faite aujourd'hui ou hier", () => {
    expect(horseMood({ ...base, sessions: [session(0)] }).mood).toBe("content");
    expect(horseMood({ ...base, sessions: [session(-1)] }).mood).toBe("content");
  });

  it("calme après un jour de repos, jamais puni", () => {
    expect(horseMood({ ...base, sessions: [session(0, "repos")] }).mood).toBe("calme");
  });

  it("rayonnant avec une série de 3 semaines et une activité récente", () => {
    const sessions = [session(-14), session(-7), session(0)];
    expect(horseMood({ ...base, sessions })).toMatchObject({ mood: "rayonnant", streakWeeks: 3 });
  });

  it("il t'attend après 5 jours sans rien, calme entre les deux", () => {
    expect(horseMood({ ...base, sessions: [session(-3)] }).mood).toBe("calme");
    expect(horseMood({ ...base, sessions: [session(-6)] }).mood).toBe("attend");
  });

  it("soins et souvenirs comptent comme de l'activité", () => {
    expect(horseMood({ ...base, appointments: [{ horseId: "h1", date: day(0), type: "veto" }] }).mood).toBe("content");
    expect(horseMood({ ...base, journal: [{ horseId: "h1", date: day(-1) }] }).mood).toBe("content");
  });

  it("un cheval ajouté cette semaine n'attend jamais, même sans rien", () => {
    expect(horseMood({ ...base, horseCreatedAt: day(-2) }).mood).toBe("calme");
    expect(horseMood({ ...base, horseCreatedAt: day(-20) }).mood).toBe("attend");
  });

  it("ignore les autres chevaux et les séances seulement prévues", () => {
    const sessions = [{ ...session(0), horseId: "h2" }, { ...session(0), completed: false }];
    expect(horseMood({ ...base, sessions }).mood).toBe("attend");
  });
});

describe("geste du jour", () => {
  const today = (h: number) => new Date(2026, 11, 10, h);
  it("rend content pour la journée un cheval qui attendait", () => {
    expect(horseMood({ ...base, gestures: [today(8)] })).toMatchObject({ mood: "content", gestureToday: true });
    expect(horseMood({ ...base, sessions: [session(-3)], gestures: [today(8)] }).mood).toBe("content");
  });
  it("celui d'hier ne compte plus, et il ne touche ni la série ni les jours sans activité", () => {
    const r = horseMood({ ...base, sessions: [session(-6)], gestures: [day(-1)] });
    expect(r).toMatchObject({ mood: "attend", gestureToday: false, daysSinceActivity: 6, streakWeeks: 1 });
    expect(horseMood({ ...base, sessions: [session(-6)], gestures: [today(8)] }).daysSinceActivity).toBe(6);
  });
  it("un jour de repos reste calme, un cheval rayonnant le reste", () => {
    expect(horseMood({ ...base, sessions: [session(0, "repos")], gestures: [today(8)] }).mood).toBe("calme");
    expect(horseMood({ ...base, sessions: [session(-14), session(-7), session(0)], gestures: [today(8)] }).mood).toBe("rayonnant");
  });
  it("compte toute la journée (le widget calcule à minuit)", () => {
    expect(horseMood({ ...base, gestures: [today(18)], now: new Date(2026, 11, 10) }).gestureToday).toBe(true);
  });
});

describe("fer porte-bonheur", () => {
  it("signale la série tenue par un fer quand la semaine dernière est vide", () => {
    // 3 semaines actives, semaine dernière (30 nov.) vide, rien cette semaine.
    const sessions = [session(-17), session(-24), session(-31)];
    expect(horseMood({ ...base, sessions })).toMatchObject({ jokerHolding: true, streakWeeks: 4 });
  });
});

describe("coatArt", () => {
  it("relie la robe saisie au dessin, la plus proche pour les robes à motifs", () => {
    expect(coatArt("Bai")).toBe("bai");
    expect(coatArt("Bai brun")).toBe("bai_brun");
    expect(coatArt("Alezan brûlé")).toBe("alezan");
    expect(coatArt("Gris pommelé")).toBe("gris");
    expect(coatArt("Aubère")).toBe("gris");
    expect(coatArt("Pie")).toBe("alezan");
    expect(coatArt("Louvet")).toBe("isabelle");
    expect(coatArt(null)).toBe("bai");
    expect(coatArt("je ne sais pas")).toBe("bai");
  });
});

describe("neoCoatArt", () => {
  it("donne enfin leur dessin aux robes à motifs", () => {
    expect(neoCoatArt("Pie")).toBe("pie");
    expect(neoCoatArt("Pie alezan")).toBe("pie");
    expect(neoCoatArt("Appaloosa")).toBe("appaloosa");
    expect(neoCoatArt("Rouan")).toBe("rouan");
    expect(neoCoatArt("Aubère")).toBe("rouan");
    expect(neoCoatArt("Gris pommelé")).toBe("gris_pommele");
    expect(neoCoatArt("Alezan crins lavés")).toBe("alezan_crins_laves");
  });
  it("reprend la robe de base sinon", () => {
    expect(neoCoatArt("Alezan brûlé")).toBe("alezan");
    expect(neoCoatArt("Bai brun")).toBe("bai_brun");
    expect(neoCoatArt("Louvet")).toBe("isabelle");
    expect(neoCoatArt("Épine")).toBe("bai");
    expect(neoCoatArt(null)).toBe("bai");
  });
});
