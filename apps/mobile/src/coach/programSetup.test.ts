import { describe, expect, it } from "vitest";
import { setupDestination, setupSteps } from "@/coach/programSetup";

const base = { discipline: "SHOW_JUMPING" as const, possible: ["flat", "obstacles", "outdoor"] as const, nextCompetition: null, weeks: null };

describe("« Créer mon programme » : peu de questions, jamais un paywall avant le résultat", () => {
  it("6 questions au plus ; le niveau seulement s'il manque, la longueur seulement en Premium", () => {
    expect(setupSteps({ hasRiderLevel: false, premium: true })).toEqual(["goal", "level", "horse", "rhythm", "grounds", "length"]);
    expect(setupSteps({ hasRiderLevel: true, premium: false })).toEqual(["goal", "horse", "rhythm", "grounds"]);
  });
});

describe("où mènent les réponses", () => {
  it("blessé ou au repos : la page de l'arrêt, jamais un programme", () => {
    expect(setupDestination({ ...base, goal: "obstacles", horse: "stop" })).toEqual({ to: "work_pause" });
  });
  it("un cheval qui reprend : la remise en forme d'abord", () => {
    expect(setupDestination({ ...base, goal: "obstacles", horse: "reprise" })).toMatchObject({ to: "program", params: { kind: "fitness" } });
  });
  it("un axe : son programme, 6 semaines par défaut", () => {
    expect(setupDestination({ ...base, goal: "flat", horse: "fit" })).toEqual({ to: "program", params: { kind: "focus", focus: "flat" }, weeks: 6 });
    expect(setupDestination({ ...base, goal: "flat", horse: "fit", weeks: 8 })).toMatchObject({ weeks: 8 });
  });
  it("concours : celui noté, sinon le formulaire du concours", () => {
    expect(setupDestination({ ...base, goal: "competition", horse: "fit", nextCompetition: "2027-03-14" })).toEqual({ to: "competition", date: "2027-03-14" });
    expect(setupDestination({ ...base, goal: "competition", horse: "fit" })).toEqual({ to: "add_competition" });
  });
});
