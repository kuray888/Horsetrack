import { describe, it, expect } from "vitest";
import glyphMap from "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json";
import { bestWeeklyStreak, computeMilestones, newlyUnlocked, nextMilestone, topTierPerFamily, nextAfter, remainingFor } from "./milestones";

const now = new Date(2026, 9, 27, 12);
const done = (date: Date, minutes = 60, horseId = "h1") => ({ horseId, date, completed: true, durationMinutes: minutes });
const weeksAgo = (n: number) => new Date(2026, 9, 27 - n * 7, 10);

describe("bestWeeklyStreak", () => {
  it("garde la meilleure série, même interrompue depuis", () => {
    const sessions = [done(weeksAgo(10)), done(weeksAgo(9)), done(weeksAgo(8)), done(weeksAgo(7)), done(weeksAgo(2))];
    expect(bestWeeklyStreak(sessions, "h1", now)).toBe(4);
  });
  it("ignore les séances non faites et les autres chevaux", () => {
    const sessions = [done(weeksAgo(1), 60, "h2"), { ...done(weeksAgo(0)), completed: false }];
    expect(bestWeeklyStreak(sessions, "h1", now)).toBe(0);
  });
});

describe("computeMilestones", () => {
  it("débloque sur des faits réels, sans rien perdre", () => {
    const sessions = Array.from({ length: 12 }, (_, i) => done(weeksAgo(i), 60));
    const ms = computeMilestones({ horseId: "h1", sessions, now });
    const byId = Object.fromEntries(ms.map((x) => [x.id, x]));
    expect(byId["sessions-10"].unlocked).toBe(true);
    expect(byId["sessions-50"].unlocked).toBe(false);
    expect(byId["sessions-50"].current).toBe(12);
    expect(byId["hours-10"].unlocked).toBe(true);
    expect(byId["streak-12"].unlocked).toBe(true);
  });

  it("compte concours, soins, souvenirs et ancienneté", () => {
    const appointments = [
      { horseId: "h1", date: new Date(2025, 8, 1), type: "concours" },
      { horseId: "h1", date: new Date(2026, 1, 1), type: "vaccination" },
      { horseId: "h1", date: new Date(2027, 0, 1), type: "concours" }, // futur : pas encore
    ];
    const ms = computeMilestones({ horseId: "h1", sessions: [], appointments, journal: [{ horseId: "h1" }], now });
    const byId = Object.fromEntries(ms.map((x) => [x.id, x]));
    expect(byId["competition-1"].unlocked).toBe(true);
    expect(byId["competition-10"].current).toBe(1);
    expect(byId["together-365"].unlocked).toBe(true);
    expect(byId["journal-10"].current).toBe(1);
  });
});

describe("newlyUnlocked / nextMilestone", () => {
  it("repère le jalon franchi par une séance cochée", () => {
    const nine = Array.from({ length: 9 }, (_, i) => done(new Date(2026, 9, 1 + i)));
    const before = computeMilestones({ horseId: "h1", sessions: nine, now });
    // Même semaine que les précédentes : seule la séance compte, pas la série.
    const after = computeMilestones({ horseId: "h1", sessions: [...nine, done(new Date(2026, 9, 10))], now });
    expect(newlyUnlocked(before, after).map((x) => x.id)).toEqual(["sessions-10", "hours-10"]);
  });
  it("propose le jalon le plus proche", () => {
    const sessions = Array.from({ length: 8 }, (_, i) => done(new Date(2026, 9, 1 + i), 30));
    expect(nextMilestone(computeMilestones({ horseId: "h1", sessions, now }))?.id).toBe("sessions-10");
  });
});

describe("icônes des badges", () => {
  it("chaque badge a une icône du jeu de l'app (jamais un emoji à l'écran)", () => {
    const all = computeMilestones({ horseId: "h", sessions: [] });
    for (const m of all) expect((glyphMap as Record<string, number>)[m.icon], m.id).toBeDefined();
  });
});

describe("nouveaux badges et badges secrets", () => {
  const now2 = new Date(2026, 11, 28, 12);
  const base = { horseId: "h1", completed: true, durationMinutes: 60 };

  it("100 km au GPS, 10 jours de repos, 30 photos", () => {
    const rides = Array.from({ length: 5 }, (_, i) => ({ ...base, date: new Date(2026, 10, 1 + i), activityType: "balade" as const, ride: { distanceMeters: 20_500, gps: true } }));
    const rests = Array.from({ length: 10 }, (_, i) => ({ ...base, date: new Date(2026, 9, 1 + i), activityType: "repos" as const }));
    const journal = Array.from({ length: 30 }, (_, i) => ({ horseId: "h1", date: new Date(2026, 8, 1 + i), photoUri: `file:///${i}.jpg` }));
    const ms = Object.fromEntries(computeMilestones({ horseId: "h1", sessions: [...rides, ...rests], journal, now: now2 }).map((x) => [x.id, x]));
    expect(ms["km-100"].unlocked).toBe(true);
    expect(ms["rest-10"].unlocked).toBe(true);
    expect(ms["photos-30"].unlocked).toBe(true);
    expect(ms["sessions-1"].art).toBe("sessions");
  });

  it("les secrets se découvrent sur des faits réels et ne sont jamais proposés comme prochain badge", () => {
    const sessions = [
      { ...base, date: new Date(2026, 11, 24, 10), activityType: "dressage" as const, time: "06:30" },
    ];
    const journal = [{ horseId: "h1", date: new Date(2026, 10, 3), weather: { code: 63 } }];
    const ms = computeMilestones({ horseId: "h1", sessions, journal, now: now2 });
    const byId = Object.fromEntries(ms.map((x) => [x.id, x]));
    expect(byId["secret-christmas"].unlocked).toBe(true);
    expect(byId["secret-rain"].unlocked).toBe(true);
    expect(byId["secret-dawn"].unlocked).toBe(true);
    const none = computeMilestones({ horseId: "h1", sessions: [{ ...base, date: new Date(2026, 5, 2), activityType: "repos" as const, time: "05:00" }], now: now2 });
    expect(none.filter((x) => x.secret && x.unlocked)).toEqual([]);
    expect(nextMilestone(none)?.secret).toBe(false);
  });
});

describe("topTierPerFamily", () => {
  it("garde le plus haut palier de chaque famille", () => {
    const sessions = Array.from({ length: 12 }, (_, i) => done(weeksAgo(i), 60));
    const shown = topTierPerFamily(computeMilestones({ horseId: "h1", sessions, now }).filter((m) => m.unlocked)).map((m) => m.id);
    expect(shown).toContain("sessions-10");
    expect(shown).not.toContain("sessions-1");
    expect(shown).toContain("streak-12");
    expect(shown).not.toContain("streak-4");
  });
});

describe("objectif suivant (goal gradient)", () => {
  const day = (d: number) => new Date(2026, 10, d, 10);
  const done = (n: number) => Array.from({ length: n }, (_, i) => ({ horseId: "h", date: day(1 + (i % 28)), completed: true, activityType: "dressage" as const, durationMinutes: 30 }));

  it("après « 10 séances », enchaîne sur « 25 séances », déjà commencé à 10/25", () => {
    const ms = computeMilestones({ horseId: "h", sessions: done(10), now: new Date(2026, 10, 30) });
    const next = nextAfter(ms, { id: "sessions-10", secret: false });
    expect(next?.id).toBe("sessions-25");
    expect(next?.current).toBe(10);
    expect(remainingFor(next!)).toBe(15);
  });

  it("premiers paliers faciles : un premier soin et un premier souvenir sont des badges", () => {
    const ms = computeMilestones({
      horseId: "h",
      sessions: [],
      appointments: [{ horseId: "h", date: day(3), type: "marechal" }],
      journal: [{ horseId: "h", date: day(4) }],
      now: new Date(2026, 10, 30),
    });
    expect(ms.find((m) => m.id === "care-1")?.unlocked).toBe(true);
    expect(ms.find((m) => m.id === "journal-1")?.unlocked).toBe(true);
  });
});


describe("badges de la rosette (1.4.0)", () => {
  it("bronze, argent, or selon la meilleure saison, jamais perdus", async () => {
    const { computeMilestones } = await import("./milestones");
    // 8 semaines actives à l'été 2026, rien depuis.
    const sessions = Array.from({ length: 8 }, (_, i) => ({ horseId: "h", date: new Date(2026, 6, 6 + i * 7), completed: true, durationMinutes: 30 }));
    const ms = computeMilestones({ horseId: "h", sessions, now: new Date(2026, 11, 4) });
    const byId = Object.fromEntries(ms.map((m) => [m.id, m]));
    expect(byId["rosette-4"].unlocked).toBe(true);
    expect(byId["rosette-8"].unlocked).toBe(true);
    expect(byId["rosette-12"]).toMatchObject({ unlocked: false, current: 8, target: 12 });
  });
});

describe("métal du badge selon son palier (1.4.0)", () => {
  const tiers = Object.fromEntries(computeMilestones({ horseId: "h1", sessions: [], now }).map((x) => [x.id, x.tier]));

  it("du bronze à l'or dans chaque famille, sans plateau de trois argents", () => {
    expect([tiers["sessions-1"], tiers["sessions-10"], tiers["sessions-25"], tiers["sessions-50"], tiers["sessions-100"]]).toEqual([1, 2, 2, 3, 3]);
    expect([tiers["hours-10"], tiers["hours-25"], tiers["hours-50"], tiers["hours-100"]]).toEqual([1, 2, 2, 3]);
    expect([tiers["streak-4"], tiers["streak-8"], tiers["streak-12"], tiers["streak-52"]]).toEqual([1, 2, 2, 3]);
  });

  it("les badges de la rosette gardent ses métaux : bronze, argent, or", () => {
    expect([tiers["rosette-4"], tiers["rosette-8"], tiers["rosette-12"]]).toEqual([1, 2, 3]);
  });

  it("famille de deux paliers : bronze puis or ; badge seul de sa famille : or", () => {
    expect([tiers["care-1"], tiers["care-5"]]).toEqual([1, 3]);
    expect([tiers["rest-3"], tiers["rest-10"]]).toEqual([1, 3]);
    expect(tiers["km-100"]).toBe(3);
    expect(tiers["together-365"]).toBe(3);
  });

  it("un secret n'a pas de métal : c'est une surprise, pas un niveau", () => {
    expect(tiers["secret-christmas"]).toBe(0);
    expect(tiers["secret-rain"]).toBe(0);
    expect(tiers["secret-dawn"]).toBe(0);
  });
});

describe("badge « programme mené au bout » (2026-12-11)", () => {
  const block = { id: "b", horseId: "h", kind: "focus" as const, focus: "flat" as const, startedAt: "2026-10-05", weeks: 6, exerciseIds: [] };
  const NOW = new Date(2026, 11, 1);
  const s = (y: number, m: number, d: number) => ({ horseId: "h", date: new Date(y, m, d), completed: true, durationMinutes: 45, activityType: "dressage" as const });
  it("bloc fini avec au moins une semaine active sur deux : le badge", () => {
    const sessions = [s(2026, 9, 6), s(2026, 9, 13), s(2026, 9, 20)];
    const m = computeMilestones({ horseId: "h", sessions, programBlocks: [block], now: NOW }).find((x) => x.id === "program-1")!;
    expect(m.unlocked).toBe(true);
  });
  it("bloc laissé de côté, arrêté ou pas fini : pas de badge", () => {
    const one = [s(2026, 9, 6)];
    const get = (blocks: (typeof block & { status?: "abandoned" })[], now = NOW) =>
      computeMilestones({ horseId: "h", sessions: one, programBlocks: blocks, now }).find((x) => x.id === "program-1")!.unlocked;
    expect(get([block])).toBe(false);
    expect(get([{ ...block, status: "abandoned" }])).toBe(false);
    expect(get([block], new Date(2026, 9, 20))).toBe(false);
  });
});
