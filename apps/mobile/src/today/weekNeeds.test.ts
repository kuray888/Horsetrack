import { describe, expect, it } from "vitest";
import { defaultWeeklyTarget, weekKey, weekNeeds, type WeekNeedsInput } from "./weekNeeds";

const H = "h1";
// Jeudi 3 décembre 2026, 15 h (semaine du lundi 30 novembre).
const NOW = new Date(2026, 11, 3, 15, 0);

const session = (d: Date, activityType = "dressage", completed = true, horseId: string | null = H) => ({
  horseId,
  date: d,
  completed,
  activityType,
  durationMinutes: 45,
});
const appt = (id: string, d: Date, type = "marechal", nextDueDate: Date | null = null, horseId: string | null = H) => ({
  id,
  horseId,
  date: d,
  type,
  nextDueDate,
});

function input(over: Partial<WeekNeedsInput> = {}): WeekNeedsInput {
  return { horseId: H, sessions: [], appointments: [], journal: [], now: NOW, target: 3, ...over };
}

describe("weekKey", () => {
  it("donne le lundi de la semaine, y compris le dimanche soir", () => {
    expect(weekKey(NOW)).toBe("2026-11-30");
    expect(weekKey(new Date(2026, 11, 6, 23, 30))).toBe("2026-11-30");
    expect(weekKey(new Date(2026, 11, 7, 0, 10))).toBe("2026-12-07");
  });
});

describe("defaultWeeklyTarget", () => {
  it("suit la charge de travail réglée sur le cheval, 3 sinon", () => {
    expect(defaultWeeklyTarget(null)).toBe(3);
    expect(defaultWeeklyTarget("NONE")).toBe(2);
    expect(defaultWeeklyTarget("ONE_TO_TWO")).toBe(2);
    expect(defaultWeeklyTarget("THREE_TO_FOUR")).toBe(3);
    expect(defaultWeeklyTarget("FIVE_TO_SIX")).toBe(5);
    expect(defaultWeeklyTarget("DAILY")).toBe(5);
  });
});

describe("Bouger", () => {
  it("compte les jours distincts avec une séance faite, repos compris", () => {
    const r = weekNeeds(
      input({
        sessions: [
          session(new Date(2026, 10, 30, 9)),
          session(new Date(2026, 10, 30, 17), "longe"),
          session(new Date(2026, 11, 1, 10), "repos"),
        ],
      })
    );
    expect(r.bouger.days).toBe(2);
    expect(r.bouger.filled).toBe(false);
  });

  it("est rempli quand l'objectif est atteint, et un repos vaut une séance", () => {
    const r = weekNeeds(
      input({
        sessions: [session(new Date(2026, 10, 30, 9)), session(new Date(2026, 11, 1, 9), "repos"), session(new Date(2026, 11, 2, 9))],
      })
    );
    expect(r.bouger).toEqual({ filled: true, days: 3, target: 3 });
  });

  it("ignore les séances prévues, celles d'un autre cheval et celles de la semaine d'avant", () => {
    const r = weekNeeds(
      input({
        sessions: [
          session(new Date(2026, 11, 1, 9), "dressage", false),
          session(new Date(2026, 11, 1, 9), "dressage", true, "autre"),
          session(new Date(2026, 10, 29, 20)),
        ],
      })
    );
    expect(r.bouger.days).toBe(0);
  });
});

describe("Soigner", () => {
  it("n'est pas rempli d'office pour un cheval sans aucun soin connu", () => {
    expect(weekNeeds(input()).soigner).toEqual({ filled: false, reason: null, overdue: false });
  });

  it("est rempli par un soin fait cette semaine", () => {
    const r = weekNeeds(input({ appointments: [appt("a", new Date(2026, 11, 2, 10), "vermifuge")] }));
    expect(r.soigner.filled).toBe(true);
    expect(r.soigner.reason).toBe("done");
  });

  it("est rempli par un soin prévu", () => {
    const r = weekNeeds(input({ appointments: [appt("a", new Date(2026, 11, 20, 10), "dentiste")] }));
    expect(r.soigner.reason).toBe("planned");
  });

  it("est rempli quand les échéances connues sont à jour", () => {
    const r = weekNeeds(input({ appointments: [appt("a", new Date(2026, 9, 1), "vaccination", new Date(2027, 3, 1))] }));
    expect(r.soigner.reason).toBe("up_to_date");
  });

  it("n'est pas rempli quand une échéance est dépassée sans rendez-vous pris", () => {
    const r = weekNeeds(
      input({
        appointments: [appt("a", new Date(2026, 8, 1), "marechal", new Date(2026, 10, 15)), appt("b", new Date(2026, 11, 20), "dentiste")],
      })
    );
    expect(r.soigner).toEqual({ filled: false, reason: null, overdue: true });
  });

  it("une échéance dépassée mais couverte par un rendez-vous pris ne compte pas comme en retard", () => {
    const r = weekNeeds(
      input({
        appointments: [appt("a", new Date(2026, 8, 1), "marechal", new Date(2026, 10, 15)), appt("b", new Date(2026, 11, 10), "marechal")],
      })
    );
    expect(r.soigner.overdue).toBe(false);
    expect(r.soigner.filled).toBe(true);
  });

  it("un soin fait cette semaine remplit le besoin même si une autre échéance est dépassée", () => {
    const r = weekNeeds(
      input({
        appointments: [appt("a", new Date(2026, 8, 1), "vaccination", new Date(2026, 10, 15)), appt("b", new Date(2026, 11, 1), "osteo")],
      })
    );
    expect(r.soigner.filled).toBe(true);
    expect(r.soigner.reason).toBe("done");
  });

  it("ne compte pas un rendez-vous qui n'est pas un soin (concours)", () => {
    const r = weekNeeds(input({ appointments: [appt("a", new Date(2026, 11, 20), "concours")] }));
    expect(r.soigner.filled).toBe(false);
  });
});

describe("Un moment à deux", () => {
  it("est rempli par un souvenir de la semaine", () => {
    const r = weekNeeds(input({ journal: [{ horseId: H, date: new Date(2026, 11, 1, 18) }] }));
    expect(r.moment).toEqual({ filled: true, count: 1 });
  });

  it("ignore les souvenirs de la semaine d'avant", () => {
    const r = weekNeeds(input({ journal: [{ horseId: H, date: new Date(2026, 10, 29, 18) }] }));
    expect(r.moment.filled).toBe(false);
  });
});

describe("rien ne baisse pendant la semaine", () => {
  it("un besoin rempli plus tôt dans la semaine reste rempli (verrou)", () => {
    // Lundi : soin prévu ; jeudi : une échéance passe en retard.
    const r = weekNeeds(
      input({
        appointments: [appt("a", new Date(2026, 6, 1), "vaccination", new Date(2026, 11, 2))],
        latched: new Set(["soigner"]),
      })
    );
    expect(r.soigner.filled).toBe(true);
    expect(r.newlyFilled).toEqual([]);
  });

  it("signale les besoins remplis depuis le dernier verrou", () => {
    const r = weekNeeds(input({ journal: [{ horseId: H, date: new Date(2026, 11, 1) }], latched: new Set(["bouger"]) }));
    expect(r.newlyFilled).toEqual(["moment"]);
  });
});

describe("humeur et semaine complète", () => {
  it("calme avec 0 ou 1 besoin, content avec 2, rayonnant avec 3, jamais « il t'attend »", () => {
    expect(weekNeeds(input()).mood).toBe("calme");
    expect(weekNeeds(input({ latched: new Set(["bouger"]) })).mood).toBe("calme");
    expect(weekNeeds(input({ latched: new Set(["bouger", "moment"]) })).mood).toBe("content");
    const full = weekNeeds(input({ latched: new Set(["bouger", "moment", "soigner"]) }));
    expect(full.mood).toBe("rayonnant");
    expect(full.complete).toBe(true);
    expect(full.filledCount).toBe(3);
  });
});
