import { describe, expect, it } from "vitest";
import { onboardingSteps } from "./steps";

describe("numéros des étapes d'onboarding", () => {
  it("parcours actuel (témoin) : discipline, cheval, besoins, première action", () => {
    expect(onboardingSteps({ livingHorse: false, rhythm: false })).toEqual({ total: 4, coat: null, rhythm: null, needs: 3, firstAction: 4 });
  });

  it("avec l'écran rythme (1.4.0) : une étape de plus, juste après le cheval", () => {
    expect(onboardingSteps({ livingHorse: false, rhythm: true })).toEqual({ total: 5, coat: null, rhythm: 3, needs: 4, firstAction: 5 });
  });

  it("avec la robe du cheval vivant en plus", () => {
    expect(onboardingSteps({ livingHorse: true, rhythm: true })).toEqual({ total: 6, coat: 3, rhythm: 4, needs: 5, firstAction: 6 });
  });
});
