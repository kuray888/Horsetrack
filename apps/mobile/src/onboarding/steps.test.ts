import { describe, expect, it } from "vitest";
import { onboardingSteps } from "./steps";

describe("numéros des étapes d'onboarding", () => {
  it("parcours actuel (témoin) : discipline, cheval, besoins, première action", () => {
    expect(onboardingSteps({ livingHorse: false, rhythm: false, coach: false })).toEqual({
      total: 4, coat: null, status: null, schedule: null, rhythm: null, needs: 3, firstAction: 4,
    });
  });

  it("avec l'écran rythme (1.4.0) : une étape de plus, juste après le cheval", () => {
    expect(onboardingSteps({ livingHorse: false, rhythm: true, coach: false })).toEqual({
      total: 5, coat: null, status: null, schedule: null, rhythm: 3, needs: 4, firstAction: 5,
    });
  });

  it("avec le coach (1.4.0) : son état, puis tes jours, juste après le cheval", () => {
    expect(onboardingSteps({ livingHorse: false, rhythm: true, coach: true })).toEqual({
      total: 7, coat: null, status: 3, schedule: 4, rhythm: 5, needs: 6, firstAction: 7,
    });
  });

  it("avec la robe en plus", () => {
    expect(onboardingSteps({ livingHorse: true, rhythm: true, coach: false })).toEqual({
      total: 6, coat: 3, status: null, schedule: null, rhythm: 4, needs: 5, firstAction: 6,
    });
  });
});
