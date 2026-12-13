import { describe, expect, it } from "vitest";
import { sessionWhy } from "@/coach/sessionWhy";

const phase = { id: "focus_work" as const, goal: "Le cœur du programme : chaque séance sert l'axe choisi." };

describe("« Pourquoi cette séance » : tiré du programme, jamais inventé", () => {
  it("la reprise de la semaine 1 passe avant tout", () => {
    expect(sessionWhy({ type: "DRESSAGE_BASICS", retest: true, firstOfWeek: true, phase, focus: "flat" })).toMatch(/semaine 1/);
  });
  it("la 1re séance de la semaine sert la compétence choisie, sinon l'axe", () => {
    expect(sessionWhy({ type: "DRESSAGE_BASICS", firstOfWeek: true, phase, focus: "flat", skill: "transitions" })).toMatch(/cœur de la semaine/);
    expect(sessionWhy({ type: "DRESSAGE_BASICS", firstOfWeek: true, phase, focus: "flat" })).toMatch(/le plat/);
  });
  it("récupération et semaine de souffle disent pourquoi c'est léger ; sinon le but de la phase", () => {
    expect(sessionWhy({ type: "RECUPERATION", firstOfWeek: false, phase })).toMatch(/Récupération/);
    expect(sessionWhy({ type: "DRESSAGE_BASICS", firstOfWeek: false, phase: { id: "breath", goal: "x" } })).toMatch(/souffle/);
    expect(sessionWhy({ type: "DRESSAGE_BASICS", firstOfWeek: false, phase })).toBe(phase.goal);
  });
});
