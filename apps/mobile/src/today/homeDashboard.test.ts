import { describe, expect, it } from "vitest";
import { lastSession, nextCare, weekDays, wellbeingToday } from "@/today/homeDashboard";

// Lundi 30 novembre 2026, 18 h.
const NOW = new Date(2026, 10, 30, 18);
const day = (d: number) => new Date(2026, 10, d);
const H = "h1";

function session(d: Date, activityType = "dressage", completed = true, horseId = H) {
  return { horseId, date: d, completed, activityType, durationMinutes: 45 };
}

describe("wellbeingToday", () => {
  it("vide quand rien n'est fait ni prévu (et ça n'est pas un échec : total 0)", () => {
    expect(wellbeingToday({ horseId: H, sessions: [], appointments: [], journal: [], now: NOW })).toEqual({ total: 0, parts: [] });
  });

  it("additionne séance, soin, souvenir et prévu ; total 100", () => {
    const w = wellbeingToday({
      horseId: H,
      sessions: [session(day(30)), session(new Date(2026, 11, 2), "cso", false)],
      appointments: [{ horseId: H, date: day(30), type: "marechal" }],
      journal: [{ horseId: H, date: day(30) }],
      now: NOW,
    });
    expect(w.parts.map((p) => p.category)).toEqual(["seance", "soin", "journal", "planning"]);
    expect(w.total).toBe(100);
  });

  it("journée complète sans soin du jour : séance, souvenir et prévu font 100", () => {
    const w = wellbeingToday({
      horseId: H,
      sessions: [session(day(30)), session(new Date(2026, 11, 2), "cso", false)],
      appointments: [],
      journal: [{ horseId: H, date: day(30) }],
      now: NOW,
    });
    expect(w.total).toBe(100);
  });

  it("un repos déclaré vaut une séance", () => {
    const w = wellbeingToday({ horseId: H, sessions: [session(day(30), "repos")], appointments: [], journal: [], now: NOW });
    expect(w.parts).toEqual([{ category: "repos", percent: 40 }]);
  });

  it("ignore les autres chevaux, les séances non faites d'hier et ce qui est prévu à plus d'une semaine", () => {
    const w = wellbeingToday({
      horseId: H,
      sessions: [session(day(30), "dressage", true, "autre"), session(day(29), "cso", false)],
      appointments: [{ horseId: H, date: new Date(2026, 11, 20), type: "veto" }],
      journal: [{ horseId: "autre", date: day(30) }],
      now: NOW,
    });
    expect(w.total).toBe(0);
  });
});

describe("weekDays", () => {
  it("lundi en tête : actif, repos, vide, puis jours à venir", () => {
    const now = new Date(2026, 11, 3, 12); // jeudi 3 décembre
    const days = weekDays({
      horseId: H,
      sessions: [session(new Date(2026, 10, 30)), session(new Date(2026, 11, 1), "repos")],
      appointments: [],
      journal: [{ horseId: H, date: new Date(2026, 11, 3) }],
      now,
    });
    expect(days).toEqual(["active", "rest", "empty", "active", "future", "future", "future"]);
  });
});

describe("nextCare / lastSession", () => {
  it("prochain soin à partir d'aujourd'hui, en jours", () => {
    const appointments = [
      { horseId: H, date: day(20), type: "veto" },
      { horseId: H, date: new Date(2026, 11, 3), type: "marechal" },
      { horseId: H, date: new Date(2026, 11, 1), type: "concours" },
    ];
    expect(nextCare({ horseId: H, appointments, now: NOW })).toEqual({ appointment: appointments[1], days: 3 });
    expect(nextCare({ horseId: H, appointments: [], now: NOW })).toBeNull();
  });

  it("dernière séance faite, hors repos et hors séances futures", () => {
    const a = session(day(28));
    const sessions = [a, session(day(29), "repos"), session(new Date(2026, 11, 2), "cso", true), session(day(29), "cso", false)];
    expect(lastSession({ horseId: H, sessions, now: NOW })).toBe(a);
  });
});
