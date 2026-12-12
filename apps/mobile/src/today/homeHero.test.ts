import { describe, expect, it } from "vitest";
import { homeHero, type HeroSession } from "@/today/homeHero";
import type { BlockWeekNow } from "@/coach/programBlock";

const now = new Date(2026, 11, 12, 10);
const today = new Date(2026, 11, 12, 9);
const tomorrow = new Date(2026, 11, 13, 9);
const s = (o: Partial<HeroSession>): HeroSession => ({ id: "s1", activityType: "plat", completed: false, date: today, durationMinutes: 45, ...o });
const week = (date: Date): BlockWeekNow =>
  ({
    index: 2,
    total: 6,
    phase: {} as never,
    sessions: [],
    next: { date, type: "DRESSAGE_BASICS", durationMin: 40, intensity: "MEDIUM", exerciseIds: ["a", "b", "c"] },
  }) as BlockWeekNow;

describe("Le gros bouton de l'Accueil", () => {
  it("rien aujourd'hui : pas de gros bouton (la carte du coach reprend)", () => {
    expect(homeHero({ sessions: [s({ date: tomorrow })], blockWeek: null, detailUnlocked: true, now })).toBeNull();
    expect(homeHero({ sessions: [], blockWeek: week(tomorrow), detailUnlocked: true, now })).toBeNull();
  });

  it("une séance prévue aujourd'hui : on la démarre", () => {
    const h = homeHero({ sessions: [s({})], blockWeek: null, detailUnlocked: false, now });
    expect(h).toMatchObject({ sessionId: "s1", durationMin: 45, guidedIds: null, programWeek: null });
  });

  it("déjà faite, ou un jour de repos : pas de gros bouton", () => {
    expect(homeHero({ sessions: [s({ completed: true })], blockWeek: week(today), detailUnlocked: true, now })).toBeNull();
    expect(homeHero({ sessions: [s({ activityType: "repos" })], blockWeek: null, detailUnlocked: true, now })).toBeNull();
  });

  it("la séance du programme : pas à pas avec le détail, sinon en direct (jamais un paywall)", () => {
    const premium = homeHero({ sessions: [], blockWeek: week(today), detailUnlocked: true, now });
    expect(premium).toMatchObject({ sessionId: null, programType: "DRESSAGE_BASICS", guidedIds: ["a", "b", "c"], programWeek: { index: 2, total: 6 } });
    const free = homeHero({ sessions: [], blockWeek: week(today), detailUnlocked: false, now });
    expect(free).toMatchObject({ guidedIds: null, programWeek: { index: 2, total: 6 } });
  });

  it("séance du planning et du programme le même jour : une seule, cochable", () => {
    const h = homeHero({ sessions: [s({})], blockWeek: week(today), detailUnlocked: true, now });
    expect(h).toMatchObject({ sessionId: "s1", durationMin: 40, guidedIds: ["a", "b", "c"] });
  });

  it("les règles du jour refusent la séance du programme : pas de gros bouton ; à alléger : durée resserrée et raison dite", () => {
    expect(homeHero({ sessions: [], blockWeek: week(today), check: { status: "skip", reason: "Il boite." }, detailUnlocked: true, now })).toBeNull();
    const light = homeHero({ sessions: [], blockWeek: week(today), check: { status: "lighter", reason: "Gêne.", maxDurationMin: 30 }, detailUnlocked: true, now });
    expect(light).toMatchObject({ durationMin: 30, lighterReason: "Gêne." });
  });

  it("une séance annulée n'est jamais proposée", () => {
    expect(homeHero({ sessions: [s({ cancelledAt: today })], blockWeek: null, detailUnlocked: true, now })).toBeNull();
  });
});
