import { describe, expect, it } from "vitest";
import { nearGoalNudge } from "./nearGoalNudgeLogic";

const base = { horseName: "Floy", badge: null, lastSentAt: null };
// Mardi 15 décembre 2026, 10 h.
const NOW = new Date(2026, 11, 15, 10);

describe("notification « presque au palier »", () => {
  it("défi à un jour du palier : demain 18 h", () => {
    const r = nearGoalNudge({ ...base, now: NOW, challenge: { remaining: 1, tierName: "argent", daysLeft: 17, done: false } });
    expect(r?.kind).toBe("challenge");
    expect(r?.at).toEqual(new Date(2026, 11, 16, 18));
  });

  it("rien si le palier est loin, déjà tout atteint, ou plus atteignable ce mois-ci", () => {
    expect(nearGoalNudge({ ...base, now: NOW, challenge: { remaining: 3, tierName: "or", daysLeft: 17, done: false } })).toBeNull();
    expect(nearGoalNudge({ ...base, now: NOW, challenge: { remaining: 0, tierName: "or", daysLeft: 17, done: true } })).toBeNull();
    const fin = new Date(2026, 11, 30, 10);
    expect(nearGoalNudge({ ...base, now: fin, challenge: { remaining: 2, tierName: "or", daysLeft: 2, done: false } })).toBeNull();
  });

  it("badge à un pas, si le défi ne propose rien", () => {
    const r = nearGoalNudge({ ...base, now: NOW, challenge: null, badge: { title: "25 séances", remaining: 1 } });
    expect(r?.kind).toBe("badge");
  });

  it("une par semaine au plus, jamais un dimanche", () => {
    const c = { remaining: 1, tierName: "argent", daysLeft: 17, done: false };
    expect(nearGoalNudge({ ...base, now: NOW, challenge: c, lastSentAt: new Date(2026, 11, 10) })).toBeNull();
    expect(nearGoalNudge({ ...base, now: NOW, challenge: c, lastSentAt: new Date(2026, 11, 7) })).not.toBeNull();
    // Samedi 19 décembre : demain est dimanche.
    expect(nearGoalNudge({ ...base, now: new Date(2026, 11, 19, 10), challenge: c })).toBeNull();
  });
});
