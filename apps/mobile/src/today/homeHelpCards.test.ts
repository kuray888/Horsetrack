import { describe, expect, it } from "vitest";
import { feedbackCardDue, homeHelpCards } from "./homeHelpCards";

const base = { tabTip: false, notificationPrompt: false, weatherSetup: false, weekSessions: 0, streakWeeks: 0 };

describe("homeHelpCards", () => {
  it("une seule carte d'aide : notifications, puis météo, puis conseil", () => {
    expect(homeHelpCards({ ...base, notificationPrompt: true, weatherSetup: true })).toMatchObject({ weatherSetup: false, dailyTip: false });
    expect(homeHelpCards({ ...base, weatherSetup: true })).toMatchObject({ weatherSetup: true, dailyTip: false });
    expect(homeHelpCards(base)).toMatchObject({ weatherSetup: false, dailyTip: true });
  });
  it("la bulle d'aide de l'Accueil (une fois) passe avant toutes les autres", () => {
    expect(homeHelpCards({ ...base, tabTip: true, notificationPrompt: true, weatherSetup: true })).toMatchObject({
      tabTip: true,
      notificationPrompt: false,
      weatherSetup: false,
      dailyTip: false,
    });
    expect(homeHelpCards({ ...base, notificationPrompt: true })).toMatchObject({ tabTip: false, notificationPrompt: true });
  });
  it("le bilan de la semaine se cache quand il n'a rien à dire", () => {
    expect(homeHelpCards(base).weekRecap).toBe(false);
    expect(homeHelpCards({ ...base, weekSessions: 2 }).weekRecap).toBe(true);
    expect(homeHelpCards({ ...base, streakWeeks: 3 }).weekRecap).toBe(true);
  });

  it("« Ton avis » (J+3, une fois) passe avant le conseil du jour, jamais avant les autres", () => {
    expect(homeHelpCards({ ...base, feedback: true })).toMatchObject({ feedback: true, dailyTip: false });
    expect(homeHelpCards({ ...base, feedback: true, weatherSetup: true })).toMatchObject({ feedback: false, weatherSetup: true });
    expect(homeHelpCards(base).feedback).toBe(false);
  });
});

describe("carte « Ton avis »", () => {
  const first = "2026-12-01T10:00:00.000Z";
  it("à partir du 3e jour, une seule fois", () => {
    expect(feedbackCardDue({ firstSeen: first, done: false }, new Date("2026-12-03T09:00:00.000Z"))).toBe(false);
    expect(feedbackCardDue({ firstSeen: first, done: false }, new Date("2026-12-04T11:00:00.000Z"))).toBe(true);
    expect(feedbackCardDue({ firstSeen: first, done: true }, new Date("2026-12-20T11:00:00.000Z"))).toBe(false);
    expect(feedbackCardDue(null, new Date("2026-12-20T11:00:00.000Z"))).toBe(false);
  });
});

describe("bilan d'un bloc terminé (1.4.0)", () => {
  const base = { tabTip: false, notificationPrompt: false, weatherSetup: true, weekSessions: 0, streakWeeks: 0, feedback: true };
  it("passe après les notifications, avant la météo, l'avis et le conseil", () => {
    const r = homeHelpCards({ ...base, blockSummary: true });
    expect(r).toMatchObject({ blockSummary: true, weatherSetup: false, feedback: false, dailyTip: false });
    expect(homeHelpCards({ ...base, blockSummary: true, notificationPrompt: true }).blockSummary).toBe(false);
  });
  it("sans bloc terminé, rien ne change", () => {
    expect(homeHelpCards({ ...base, blockSummary: false }).weatherSetup).toBe(true);
  });
});
