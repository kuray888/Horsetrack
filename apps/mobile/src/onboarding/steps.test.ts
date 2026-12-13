import { describe, expect, it } from "vitest";
import { onboardingSteps } from "./steps";

describe("numéros des étapes d'onboarding", () => {
  it("parcours actuel (témoin) : discipline, cheval, besoins, première action", () => {
    expect(onboardingSteps({ livingHorse: false, rhythm: false, coach: false })).toEqual({
      total: 4, coat: null, status: null, schedule: null, goal: null, pause: null, rhythm: null, needs: 3, firstAction: 4,
    });
  });

  it("avec l'écran rythme (1.4.0) : une étape de plus, juste après le cheval", () => {
    expect(onboardingSteps({ livingHorse: false, rhythm: true, coach: false })).toEqual({
      total: 5, coat: null, status: null, schedule: null, goal: null, pause: null, rhythm: 3, needs: 4, firstAction: 5,
    });
  });

  it("avec le coach (1.4.0) : son état, tes jours, puis ton objectif ; le rythme se déduit des jours (plus d'écran rythme)", () => {
    expect(onboardingSteps({ livingHorse: false, rhythm: true, coach: true, canPlan: true })).toEqual({
      total: 7, coat: null, status: 3, schedule: 4, goal: 5, pause: null, rhythm: null, needs: 6, firstAction: 7,
    });
  });

  it("avec le coach, cheval blessé ou au repos : son arrêt (depuis quand, combien de temps) à la place de tes jours", () => {
    expect(onboardingSteps({ livingHorse: false, rhythm: true, coach: true, canPlan: false })).toEqual({
      total: 6, coat: null, status: 3, schedule: null, goal: null, pause: 4, rhythm: null, needs: 5, firstAction: 6,
    });
  });

  it("avec la robe en plus", () => {
    expect(onboardingSteps({ livingHorse: true, rhythm: true, coach: false })).toEqual({
      total: 6, coat: 3, status: null, schedule: null, goal: null, pause: null, rhythm: 4, needs: 5, firstAction: 6,
    });
  });
});

describe("parcours court (test A/B onboarding_short)", () => {
  it("sans robe ni besoins : discipline, cheval, état, jours, objectif, première action", () => {
    expect(onboardingSteps({ livingHorse: true, rhythm: true, coach: true, canPlan: true, short: true })).toEqual({
      total: 6, coat: null, status: 3, schedule: 4, goal: 5, pause: null, rhythm: null, needs: null, firstAction: 6,
    });
  });
});
