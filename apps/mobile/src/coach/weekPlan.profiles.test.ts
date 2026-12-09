import { describe, expect, it } from "vitest";
import { weekPlan } from "@/coach/weekPlan";
import { baseContext } from "@/coach/eval/scenarios";
import type { CoachContext, CoachHorseInput } from "@/coach/facts";
import type { SessionType } from "@/lib/sessionContent";

/**
 * Le programme suit les réponses de l'onboarding et la fiche du cheval
 * (discipline, niveau du cavalier, forme, santé, taille, temps disponible) :
 * on le calcule sur 4 semaines pleines et on regarde ce qu'il propose.
 */
const MONDAY = new Date(2026, 10, 2); // lundi 2 novembre 2026
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

function program(
  horse: Partial<CoachHorseInput>,
  opts: { rider?: Partial<CoachContext["rider"]>; minutes?: number; target?: number } = {}
): { type: SessionType; minutes: number }[] {
  const out: { type: SessionType; minutes: number }[] = [];
  for (let w = 0; w < 4; w++) {
    const weekStart = new Date(MONDAY.getFullYear(), MONDAY.getMonth(), MONDAY.getDate() + 7 * w);
    const ctx = baseContext(
      {
        now: new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate(), 7),
        sessions: [],
        forecast: null,
        rider: { level: "AMATEUR", goal: "PROGRESS", discipline: horse.discipline ?? "DRESSAGE", ...opts.rider } as CoachContext["rider"],
      },
      horse
    );
    const plan = weekPlan(ctx, { weekStart, availability: { weekdays: ALL_DAYS, minutes: opts.minutes ?? 60, target: opts.target ?? 4 } });
    if (plan.status !== "ok") continue;
    for (const d of plan.days) {
      if (d.kind === "session" && d.suggestion.sessionType) out.push({ type: d.suggestion.sessionType, minutes: d.suggestion.durationMin });
    }
  }
  return out;
}

const types = (p: { type: SessionType }[]) => new Set(p.map((x) => x.type));

describe("le programme suit les informations du cheval et du cavalier", () => {
  it("4 semaines, l'objectif de séances tenu, des séances variées", () => {
    const p = program({ discipline: "DRESSAGE" });
    expect(p.length).toBe(16);
    expect(types(p).size).toBeGreaterThanOrEqual(3);
  });

  it("obstacle : il y a du saut ou des barres au programme", () => {
    const p = types(program({ discipline: "SHOW_JUMPING" }));
    expect(p.has("OBSTACLE") || p.has("BARRES_AU_SOL")).toBe(true);
  });

  it("dressage : jamais de saut d'obstacles", () => {
    expect(types(program({ discipline: "DRESSAGE" })).has("OBSTACLE")).toBe(false);
  });

  it("cavalier débutant : ni saut ni travail en côte, même en obstacle", () => {
    const p = types(program({ discipline: "SHOW_JUMPING" }, { rider: { level: "BEGINNER" } }));
    expect(p.has("OBSTACLE")).toBe(false);
    expect(p.has("RENFORCEMENT")).toBe(false);
  });

  it("cheval en reprise : 40 min au plus, ni saut ni côte", () => {
    const p = program({ discipline: "SHOW_JUMPING", fitnessLevel: "REOPENING" });
    expect(p.length).toBeGreaterThan(0);
    expect(Math.max(...p.map((x) => x.minutes))).toBeLessThanOrEqual(40);
    expect(types(p).has("OBSTACLE")).toBe(false);
    expect(types(p).has("RENFORCEMENT")).toBe(false);
  });

  it("arthrose déclarée : jamais de saut", () => {
    expect(types(program({ discipline: "SHOW_JUMPING", healthConditions: ["Arthrose"] })).has("OBSTACLE")).toBe(false);
  });

  it("poney : 50 min au plus", () => {
    const p = program({ discipline: "DRESSAGE", heightCm: 140 });
    expect(Math.max(...p.map((x) => x.minutes))).toBeLessThanOrEqual(50);
  });

  it("30 minutes de libre : aucune séance plus longue", () => {
    const p = program({ discipline: "DRESSAGE" }, { minutes: 30 });
    expect(Math.max(...p.map((x) => x.minutes))).toBeLessThanOrEqual(30);
  });

  it("2 séances visées par semaine : 2 séances, pas plus", () => {
    expect(program({ discipline: "DRESSAGE" }, { target: 2 }).length).toBe(8);
  });
});
