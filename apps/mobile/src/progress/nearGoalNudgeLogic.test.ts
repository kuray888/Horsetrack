import { describe, expect, it } from "vitest";
import { nearGoalNudge } from "./nearGoalNudgeLogic";

const base = { horseName: "Floy", badge: null, lastSentAt: null };
// Mardi 15 décembre 2026, 10 h.
const NOW = new Date(2026, 11, 15, 10);
const SEASON_END = new Date(2027, 0, 1);
const rosette = (remaining: number, weekCounted = false, seasonEnd = SEASON_END) => ({ remaining, tierName: "argent", weekCounted, seasonEnd });

describe("notification « presque au palier »", () => {
  it("rosette à une semaine du palier, semaine pas encore comptée : demain 18 h", () => {
    const r = nearGoalNudge({ ...base, now: NOW, rosette: rosette(1) });
    expect(r?.kind).toBe("rosette");
    expect(r?.vars).toMatchObject({ name: "Floy", tier: "argent" });
    expect(r?.at).toEqual(new Date(2026, 11, 16, 18));
  });

  it("rien si le palier est loin, si la semaine compte déjà, ou si la saison finit avant", () => {
    expect(nearGoalNudge({ ...base, now: NOW, rosette: rosette(2) })).toBeNull();
    expect(nearGoalNudge({ ...base, now: NOW, rosette: rosette(1, true) })).toBeNull();
    expect(nearGoalNudge({ ...base, now: NOW, rosette: rosette(1, false, new Date(2026, 11, 16, 12)) })).toBeNull();
  });

  it("le dimanche, la semaine déjà comptée n'empêche pas d'annoncer la suivante (lundi 18 h)", () => {
    const sunday = new Date(2026, 11, 20, 10);
    expect(nearGoalNudge({ ...base, now: sunday, rosette: rosette(1, true) })?.at).toEqual(new Date(2026, 11, 21, 18));
  });

  it("badge à un pas, si la rosette ne propose rien", () => {
    const r = nearGoalNudge({ ...base, now: NOW, rosette: null, badge: { title: "25 séances", remaining: 1 } });
    expect(r?.kind).toBe("badge");
  });

  it("une par semaine au plus, jamais un dimanche", () => {
    expect(nearGoalNudge({ ...base, now: NOW, rosette: rosette(1), lastSentAt: new Date(2026, 11, 10) })).toBeNull();
    expect(nearGoalNudge({ ...base, now: NOW, rosette: rosette(1), lastSentAt: new Date(2026, 11, 7) })).not.toBeNull();
    // Samedi 19 décembre : demain est dimanche.
    expect(nearGoalNudge({ ...base, now: new Date(2026, 11, 19, 10), rosette: rosette(1) })).toBeNull();
  });
});
