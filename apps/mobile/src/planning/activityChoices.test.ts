import { describe, expect, it } from "vitest";
import { activityChoices, ALL_ACTIVITIES } from "./activityChoices";

const NOW = new Date(2026, 11, 4, 18);
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const s = (activityType: string, ago = 1) => ({ activityType, date: daysAgo(ago) });

describe("activityChoices (types de séance, les plus utilisés d'abord)", () => {
  it("sans historique : 4 types courants, plus le repos ; le reste est replié", () => {
    const c = activityChoices({ sessions: [], selected: "dressage", now: NOW });
    expect(c.shown).toEqual(["dressage", "plat", "cso", "balade", "repos"]);
    expect(c.hidden.length).toBe(ALL_ACTIVITIES.length - 5);
    expect([...c.shown, ...c.hidden].sort()).toEqual([...ALL_ACTIVITIES].sort());
  });

  it("met en tête ce que le cavalier note le plus (les 4 premiers)", () => {
    const sessions = [s("longe"), s("longe"), s("longe"), s("trec"), s("trec"), s("pansage"), s("endurance")];
    const c = activityChoices({ sessions, selected: "longe", now: NOW });
    // longe 3, trec 2, puis endurance et pansage (1 chacun) dans l'ordre par défaut
    expect(c.shown).toEqual(["longe", "trec", "endurance", "pansage", "repos"]);
  });

  it("complète avec l'ordre par défaut quand peu de types ont servi", () => {
    const c = activityChoices({ sessions: [s("longe"), s("longe")], selected: "longe", now: NOW });
    expect(c.shown).toEqual(["longe", "dressage", "plat", "cso", "repos"]);
  });

  it("le repos reste toujours visible : un jour de repos remplit « Bouger »", () => {
    const sessions = ["cso", "cso", "plat", "plat", "balade", "longe"].map((a) => s(a));
    expect(activityChoices({ sessions, selected: "cso", now: NOW }).shown).toContain("repos");
  });

  it("le type choisi reste visible (modification, scan, « Planifier la prochaine »)", () => {
    const c = activityChoices({ sessions: [], selected: "trec", now: NOW });
    expect(c.shown).toContain("trec");
    expect(c.hidden).not.toContain("trec");
  });

  it("oublie ce qui date de plus de 120 jours", () => {
    const old = [s("trec", 200), s("trec", 200), s("trec", 200)];
    expect(activityChoices({ sessions: old, selected: "dressage", now: NOW }).shown).not.toContain("trec");
  });

  it("ignore un type inconnu (version plus récente de l'app sur un autre appareil)", () => {
    const c = activityChoices({ sessions: [s("voltige"), s("voltige")], selected: "dressage", now: NOW });
    expect(c.shown).not.toContain("voltige");
  });
});
