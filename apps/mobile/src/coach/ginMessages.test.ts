import { describe, expect, it } from "vitest";
import { ginMessages, type GinInput } from "./ginMessages";

const now = new Date(2026, 11, 9, 10); // mercredi 9 décembre 2026
const base: GinInput = { horseId: "h1", horseName: "Recette", now, appointments: [], checkIn: null };
const appt = (p: Partial<GinInput["appointments"][number]>) => ({ horseId: "h1", type: "vermifuge", title: "Vermifuge", date: new Date(2026, 8, 1), nextDueDate: null, ...p });

describe("Gin écrit le premier (onglet Coach), à partir du carnet, sans IA", () => {
  it("rien à dire : aucun message (jamais de soin « en retard » inventé)", () => {
    expect(ginMessages(base)).toEqual([]);
  });

  it("un soin à prévoir dans les 14 jours, d'après la dernière échéance notée", () => {
    const m = ginMessages({ ...base, appointments: [appt({ nextDueDate: new Date(2026, 11, 20) })] });
    expect(m).toHaveLength(1);
    expect(m[0].id).toBe("care_due");
    expect(m[0].text).toContain("Vermifuge");
    expect(m[0].text).toContain("Recette");
    expect(m[0].text).toContain("20");
    expect(m[0].action?.href).toContain("/horse/h1");
  });

  it("échéance passée : une question, pas un reproche", () => {
    const m = ginMessages({ ...base, appointments: [appt({ nextDueDate: new Date(2026, 11, 1) })] });
    expect(m[0].text).toMatch(/c'est fait \?/);
  });

  it("déjà replanifié (un rendez-vous du même soin à venir) : rien", () => {
    const m = ginMessages({ ...base, appointments: [appt({ nextDueDate: new Date(2026, 11, 20) }), appt({ date: new Date(2026, 11, 18) })] });
    expect(m).toEqual([]);
  });

  it("concours dans les 3 semaines : sa préparation, en un toucher", () => {
    const m = ginMessages({ ...base, appointments: [appt({ type: "concours", title: "CSO Lamotte", date: new Date(2026, 11, 18) })] });
    expect(m[0].id).toBe("competition");
    expect(m[0].text).toContain("9 jours");
    expect(m[0].action?.href).toContain("/program?kind=competition&date=2026-12-18");
  });

  it("il boite aujourd'hui : pas de séance, et l'Urgence à portée", () => {
    const m = ginMessages({ ...base, checkIn: "lame" });
    expect(m[0].id).toBe("checkin");
    expect(m[0].action?.href).toBe("/emergency");
  });

  it("d'un autre cheval : rien ; au plus 3 messages, le plus urgent d'abord", () => {
    expect(ginMessages({ ...base, appointments: [appt({ horseId: "h2", nextDueDate: new Date(2026, 11, 20) })] })).toEqual([]);
    const many = ginMessages({
      ...base,
      checkIn: "stiff",
      appointments: [
        appt({ nextDueDate: new Date(2026, 11, 20) }),
        appt({ type: "vaccination", title: "Grippe", nextDueDate: new Date(2026, 11, 15) }),
        appt({ type: "concours", title: "CSO", date: new Date(2026, 11, 18) }),
      ],
    });
    expect(many).toHaveLength(3);
    expect(many[0].id).toBe("checkin");
  });
});
