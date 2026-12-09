import { describe, expect, it } from "vitest";
import { firstWeekChecks, onboardingFirstWeek } from "./firstWeek";
import type { HorseDraft } from "./store";
import { horseStatusPatch } from "./horseStatus";

// Mardi 8 décembre 2026, 10 h.
const NOW = new Date(2026, 11, 8, 10);
const rider = { level: "AMATEUR" as const, mainDiscipline: "DRESSAGE" as const, rideFrequency: null, primaryGoal: null };
const BLANK: HorseDraft = {
  localId: "h", name: "Recette", photoUrl: null, birthYear: null, sex: null, breed: null, coat: null, heightCm: null, weightKg: null,
  discipline: null, level: null, fitnessLevel: null, workload: null, strengths: [], weaknesses: [], temperament: [],
  healthConditions: [], restDayActivities: [], injuries: [], isPrimary: true,
};
const horse = (patch: Partial<HorseDraft> = {}): HorseDraft => ({ ...BLANK, ...horseStatusPatch("fit", []), ...patch });

describe("« Sa première semaine » (onboarding, page 1 du paywall)", () => {
  it("cheval en forme : des séances les jours choisis, la première détaillée", () => {
    const r = onboardingFirstWeek({ horse: horse(), rider, firstAction: null, availability: { weekdays: [2, 4, 6], minutes: 45 }, now: NOW });
    expect(r.plan.status).toBe("ok");
    if (r.plan.status !== "ok") return;
    const sessions = r.plan.days.filter((d) => d.kind === "session");
    expect(sessions.map((d) => d.date.getDay())).toEqual([2, 4, 6]);
    expect(r.first?.date.getDate()).toBe(8);
  });

  it("blessé ou au repos : pas de séance", () => {
    const injured = onboardingFirstWeek({ horse: horse(horseStatusPatch("injured", [])), rider, firstAction: null, availability: { weekdays: [6], minutes: 45 }, now: NOW });
    expect(injured.plan.status).toBe("vet");
    expect(injured.first).toBeNull();
  });

  it("la première séance choisie à l'onboarding compte : pas de doublon ce jour-là", () => {
    const r = onboardingFirstWeek({
      horse: horse(),
      rider,
      firstAction: { kind: "session", activity: "dressage", day: "2026-12-10" },
      availability: { weekdays: [2, 4, 6], minutes: 45 },
      now: NOW,
    });
    if (r.plan.status !== "ok") throw new Error("plan attendu");
    expect(r.plan.days.find((d) => d.date.getDate() === 10)?.kind).toBe("planned");
  });

  it("discipline et niveau du cheval pas encore saisis : ceux du cavalier", () => {
    const r = onboardingFirstWeek({ horse: horse({ discipline: null, level: null }), rider, firstAction: null, availability: { weekdays: [6], minutes: 45 }, now: NOW });
    expect(r.plan.status).toBe("ok");
  });
});

describe("« Ce qu'on a pris en compte » (1.4.0)", () => {
  it("des lignes vraies : jours, durée au plus, forme, repos", () => {
    const r = onboardingFirstWeek({ horse: horse(), rider, firstAction: null, availability: { weekdays: [2, 4, 6], minutes: 45 }, now: NOW });
    const checks = firstWeekChecks({ plan: r.plan, weekdays: [2, 4, 6], minutes: 45, reopening: false });
    expect(checks[0]).toBe("Tes 3 jours libres de la semaine");
    expect(checks[1]).toMatch(/^Des séances de \d+ min au plus$/);
    const max = Number(checks[1].match(/\d+/)![0]);
    expect(max).toBeLessThanOrEqual(45);
    expect(checks).toContain("Le travail adapté à sa forme et à son niveau");
    expect(checks).toContain("Au moins un jour sans monter");
  });

  it("en reprise, la ligne le dit ; sans plan, rien", () => {
    const r = onboardingFirstWeek({ horse: horse(horseStatusPatch("reopening", [])), rider, firstAction: null, availability: { weekdays: [2, 4], minutes: 30 }, now: NOW });
    expect(firstWeekChecks({ plan: r.plan, weekdays: [2, 4], minutes: 30, reopening: true })).toContain("Une reprise en douceur, adaptée à sa forme");
    const vet = onboardingFirstWeek({ horse: horse(horseStatusPatch("injured", [])), rider, firstAction: null, availability: { weekdays: [6], minutes: 45 }, now: NOW });
    expect(firstWeekChecks({ plan: vet.plan, weekdays: [6], minutes: 45, reopening: false })).toEqual([]);
  });
});
