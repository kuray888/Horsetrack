import { describe, expect, it } from "vitest";
import { CARE_STATUS_TYPES, careStatuses, careBookUpToDate } from "./careStatus";

const H = "h1";
const NOW = new Date(2026, 11, 4, 10);
const a = (id: string, type: string, date: Date, nextDueDate: Date | null = null, horseId = H) => ({ id, horseId, type, date, nextDueDate });
const byType = (list: ReturnType<typeof careStatuses>) => Object.fromEntries(list.map((s) => [s.type, s]));

describe("carnet de santé « à jour »", () => {
  it("suit maréchal, vermifuge, vaccins et dentiste, dans cet ordre", () => {
    expect(CARE_STATUS_TYPES).toEqual(["marechal", "vermifuge", "vaccination", "dentiste"]);
    expect(careStatuses({ horseId: H, appointments: [], now: NOW }).map((s) => s.state)).toEqual(["none", "none", "none", "none"]);
  });

  it("à jour : une échéance connue, pas encore passée", () => {
    const s = byType(careStatuses({ horseId: H, appointments: [a("1", "vaccination", new Date(2026, 3, 1), new Date(2027, 3, 1))], now: NOW }));
    expect(s.vaccination).toMatchObject({ state: "up_to_date", date: new Date(2027, 3, 1), lastDate: new Date(2026, 3, 1) });
  });

  it("prévu : un rendez-vous à venir passe avant l'échéance", () => {
    const s = byType(
      careStatuses({
        horseId: H,
        appointments: [a("1", "marechal", new Date(2026, 9, 1), new Date(2026, 10, 15)), a("2", "marechal", new Date(2026, 11, 10, 9))],
        now: NOW,
      })
    );
    expect(s.marechal).toMatchObject({ state: "planned", date: new Date(2026, 11, 10, 9), lastDate: new Date(2026, 9, 1) });
  });

  it("à reprogrammer : échéance passée sans rendez-vous pris", () => {
    const s = byType(careStatuses({ horseId: H, appointments: [a("1", "vermifuge", new Date(2026, 6, 1), new Date(2026, 10, 1))], now: NOW }));
    expect(s.vermifuge).toMatchObject({ state: "overdue", date: new Date(2026, 10, 1) });
  });

  it("noté : un soin passé sans échéance", () => {
    const s = byType(careStatuses({ horseId: H, appointments: [a("1", "dentiste", new Date(2026, 1, 1))], now: NOW }));
    expect(s.dentiste).toMatchObject({ state: "recorded", date: null, lastDate: new Date(2026, 1, 1) });
  });

  it("l'échéance la plus récente compte, pas une ancienne déjà dépassée", () => {
    const s = byType(
      careStatuses({
        horseId: H,
        appointments: [a("1", "marechal", new Date(2026, 6, 1), new Date(2026, 7, 15)), a("2", "marechal", new Date(2026, 10, 20), new Date(2027, 0, 5))],
        now: NOW,
      })
    );
    expect(s.marechal.state).toBe("up_to_date");
  });

  it("ignore les autres chevaux", () => {
    const s = byType(careStatuses({ horseId: H, appointments: [a("1", "dentiste", new Date(2026, 1, 1), null, "autre")], now: NOW }));
    expect(s.dentiste.state).toBe("none");
  });

  it("le carnet est à jour quand rien n'est à reprogrammer et qu'au moins un soin est suivi", () => {
    expect(careBookUpToDate(careStatuses({ horseId: H, appointments: [], now: NOW }))).toBe(false);
    expect(careBookUpToDate(careStatuses({ horseId: H, appointments: [a("1", "vaccination", new Date(2026, 3, 1), new Date(2027, 3, 1))], now: NOW }))).toBe(true);
    expect(
      careBookUpToDate(
        careStatuses({
          horseId: H,
          appointments: [a("1", "vaccination", new Date(2026, 3, 1), new Date(2027, 3, 1)), a("2", "vermifuge", new Date(2026, 6, 1), new Date(2026, 10, 1))],
          now: NOW,
        })
      )
    ).toBe(false);
  });
});
