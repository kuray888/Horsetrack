import { describe, expect, it } from "vitest";
import { morningCheckInContent, MORNING_CHECKIN_HOUR } from "./morningCheckIn";

describe("rappel du matin « Comment va … aujourd'hui ? » (à activer, éteint par défaut)", () => {
  it("à 8 h, au nom du cheval, sans reproche ni série", () => {
    expect(MORNING_CHECKIN_HOUR).toBe(8);
    const c = morningCheckInContent("Recette");
    expect(c.title).toBe("Comment va Recette aujourd'hui ?");
    expect(c.body).not.toMatch(/série|oublié|retard/i);
  });
  it("sans nom : « ton cheval »", () => {
    expect(morningCheckInContent(" ").title).toBe("Comment va ton cheval aujourd'hui ?");
  });
});
