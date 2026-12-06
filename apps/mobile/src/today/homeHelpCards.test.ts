import { describe, expect, it } from "vitest";
import { homeHelpCards } from "./homeHelpCards";

const base = { notificationPrompt: false, weatherSetup: false, weekSessions: 0, streakWeeks: 0 };

describe("homeHelpCards", () => {
  it("une seule carte d'aide : notifications, puis météo, puis conseil", () => {
    expect(homeHelpCards({ ...base, notificationPrompt: true, weatherSetup: true })).toMatchObject({ weatherSetup: false, dailyTip: false });
    expect(homeHelpCards({ ...base, weatherSetup: true })).toMatchObject({ weatherSetup: true, dailyTip: false });
    expect(homeHelpCards(base)).toMatchObject({ weatherSetup: false, dailyTip: true });
  });
  it("le bilan de la semaine se cache quand il n'a rien à dire", () => {
    expect(homeHelpCards(base).weekRecap).toBe(false);
    expect(homeHelpCards({ ...base, weekSessions: 2 }).weekRecap).toBe(true);
    expect(homeHelpCards({ ...base, streakWeeks: 3 }).weekRecap).toBe(true);
  });
});
