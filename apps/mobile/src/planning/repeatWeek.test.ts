import { describe, expect, it } from "vitest";
import { emptyPlanReason, repeatLastWeek, targetWeekStart, type RepeatableSession } from "./repeatWeek";

const H = "h1";
const s = (id: string, date: Date, patch: Partial<RepeatableSession> = {}): RepeatableSession => ({
  id,
  horseId: H,
  activityType: "dressage",
  customActivityLabel: null,
  date,
  time: "18:00",
  durationMinutes: 45,
  intensity: "MEDIUM",
  completed: true,
  slotId: null,
  cancelledAt: null,
  ...patch,
});

// Dimanche 6 décembre 2026, 19 h : on planifie la semaine du 7.
const SUNDAY = new Date(2026, 11, 6, 19);

describe("semaine à planifier", () => {
  it("le dimanche, c'est la semaine qui vient ; en semaine, la semaine en cours", () => {
    expect(targetWeekStart(SUNDAY)).toEqual(new Date(2026, 11, 7));
    expect(targetWeekStart(new Date(2026, 11, 3, 9))).toEqual(new Date(2026, 10, 30));
  });
});

describe("reprendre la semaine passée", () => {
  it("propose les mêmes séances, au même jour de la semaine et à la même heure", () => {
    const r = repeatLastWeek({
      horseId: H,
      sessions: [s("a", new Date(2026, 11, 1)), s("b", new Date(2026, 11, 4), { activityType: "cso", time: "10:00", completed: false })],
      now: SUNDAY,
    });
    expect(r.map((p) => [p.date.getDate(), p.activityType, p.time, p.durationMinutes])).toEqual([
      [8, "dressage", "18:00", 45],
      [11, "cso", "10:00", 45],
    ]);
    expect(r[0].sourceId).toBe("a");
  });

  it("ignore les repos, les séances annulées, les créneaux réguliers et les autres chevaux", () => {
    const r = repeatLastWeek({
      horseId: H,
      sessions: [
        s("a", new Date(2026, 11, 1), { activityType: "repos" }),
        s("b", new Date(2026, 11, 2), { cancelledAt: new Date() }),
        s("c", new Date(2026, 11, 3), { slotId: "slot1" }),
        s("d", new Date(2026, 11, 4), { horseId: "autre" }),
      ],
      now: SUNDAY,
    });
    expect(r).toEqual([]);
  });

  it("ne propose pas ce qui est déjà prévu ce jour-là avec la même activité", () => {
    const r = repeatLastWeek({
      horseId: H,
      sessions: [s("a", new Date(2026, 11, 1)), s("x", new Date(2026, 11, 8), { completed: false, time: "09:00" })],
      now: SUNDAY,
    });
    expect(r).toEqual([]);
  });

  it("en semaine, ne propose pas les jours déjà passés", () => {
    // Jeudi 3 décembre : semaine en cours ; source = semaine du 23 novembre.
    const r = repeatLastWeek({
      horseId: H,
      sessions: [s("a", new Date(2026, 10, 23)), s("b", new Date(2026, 10, 26)), s("c", new Date(2026, 10, 28))],
      now: new Date(2026, 11, 3, 9),
    });
    expect(r.map((p) => p.date.getDate())).toEqual([3, 5]);
  });
});

describe("rien à proposer : pourquoi", () => {
  it("semaine passée vide (compte neuf) : rien à reprendre, jamais « tout est déjà prévu »", () => {
    expect(emptyPlanReason({ horseId: H, sessions: [s("x", new Date(2026, 11, 4))], now: new Date(2026, 11, 4, 17) })).toBe("nothing");
  });
  it("séances de la semaine passée déjà reprises : tout est prévu", () => {
    const sessions = [s("a", new Date(2026, 11, 1)), s("a2", new Date(2026, 11, 8))];
    expect(emptyPlanReason({ horseId: H, sessions, now: SUNDAY })).toBe("planned");
  });
  it("leurs jours sont passés (vendredi, séances du lundi) : plus rien pour les jours qui restent", () => {
    expect(emptyPlanReason({ horseId: H, sessions: [s("a", new Date(2026, 10, 23))], now: new Date(2026, 11, 4, 17) })).toBe("past");
  });
});
