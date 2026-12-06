import { describe, expect, it } from "vitest";
import {
  appointmentDateChoices,
  appointmentMissingHint,
  defaultAppointmentTitle,
  expenseMissingHint,
  pastDateChoices,
  recordedCareForm,
  withAppointmentDate,
  sessionDateChoices,
  withAppointmentType,
} from "@/agenda/formDefaults";

const NOW = new Date(2026, 11, 1, 15, 30);
const iso = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

describe("withAppointmentType", () => {
  it("remplit le titre quand il est vide et le suit quand on change de type", () => {
    const a = withAppointmentType({ type: "veto" as const, title: "" }, "marechal");
    expect(a).toEqual({ type: "marechal", title: defaultAppointmentTitle("marechal") });
    const b = withAppointmentType(a, "vaccination");
    expect(b.title).toBe(defaultAppointmentTitle("vaccination"));
  });

  it("n'écrase jamais un titre saisi à la main", () => {
    const f = withAppointmentType({ type: "marechal" as const, title: "Ferrure de Gin" }, "veto");
    expect(f.title).toBe("Ferrure de Gin");
    expect(f.type).toBe("veto");
  });

  it("concours et autre n'ont pas de titre proposé : un titre proposé est retiré", () => {
    expect(withAppointmentType({ type: "marechal" as const, title: defaultAppointmentTitle("marechal") }, "concours").title).toBe("");
  });
});

describe("appointmentDateChoices", () => {
  it("aujourd'hui, demain et le rythme de la ferrure (6 semaines)", () => {
    const c = appointmentDateChoices("marechal", NOW);
    expect(c.map((x) => iso(x.date))).toEqual(["2026-12-1", "2026-12-2", "2027-1-12"]);
  });

  it("pas de rythme pour un concours ou autre : seulement aujourd'hui et demain", () => {
    expect(appointmentDateChoices("concours", NOW)).toHaveLength(2);
  });
});

describe("pastDateChoices et indications", () => {
  it("aujourd'hui et hier", () => {
    expect(pastDateChoices(NOW).map((x) => iso(x.date))).toEqual(["2026-12-1", "2026-11-30"]);
  });

  it("dit ce qui manque", () => {
    expect(appointmentMissingHint({ title: "", date: null })).toBeTruthy();
    expect(appointmentMissingHint({ title: "Ferrure", date: null })).toBeTruthy();
    expect(appointmentMissingHint({ title: "Ferrure", date: NOW })).toBeNull();
    expect(expenseMissingHint({ amount: "" }, 0)).toBeTruthy();
    expect(expenseMissingHint({ amount: "42" }, 42)).toBeNull();
  });

  it("séance : hier, aujourd'hui, demain", () => {
    expect(sessionDateChoices(NOW).map((x) => iso(x.date))).toEqual(["2026-11-30", "2026-12-1", "2026-12-2"]);
  });
});

describe("recordedCareForm (« + » > Soin, « Noter : Soigner »)", () => {
  const empty = {
    type: "autre" as const,
    title: "",
    date: null as Date | null,
    reminder: "1d" as "1d" | "none" | "1h",
    autoReminder: null as "1d" | "none" | "1h" | null,
  };

  it("propose aujourd'hui : plus besoin de choisir une date pour un soin déjà fait", () => {
    const f = recordedCareForm(empty, NOW);
    expect(f.type).toBe("veto");
    expect(f.title).toBe(defaultAppointmentTitle("veto"));
    expect(iso(f.date!)).toBe(iso(NOW));
    expect(f.date!.getHours()).toBe(0);
  });

  it("sans rappel : un rappel « 1 jour avant » d'un soin d'aujourd'hui ne partirait jamais", () => {
    expect(recordedCareForm(empty, NOW).reminder).toBe("none");
  });

  it("le rappel revient si la date passe dans le futur (« Dans 2 sem. »), et repart s'il revient à aujourd'hui", () => {
    const care = recordedCareForm(empty, NOW);
    const later = withAppointmentDate(care, new Date(2026, 11, 15), NOW);
    expect(later.reminder).toBe("1d");
    expect(withAppointmentDate(later, new Date(2026, 11, 1), NOW).reminder).toBe("none");
  });

  it("un rappel choisi à la main n'est plus jamais changé par la date", () => {
    const touched = { ...recordedCareForm(empty, NOW), reminder: "1h" as const, autoReminder: null };
    expect(withAppointmentDate(touched, new Date(2026, 11, 15), NOW).reminder).toBe("1h");
    expect(withAppointmentDate({ ...empty, date: NOW }, new Date(2026, 11, 15), NOW).reminder).toBe("1d");
  });

  it("garde une date déjà posée (scan, réouverture) et son rappel", () => {
    const d = new Date(2026, 11, 20);
    const f = recordedCareForm({ ...empty, date: d }, NOW);
    expect(f.date).toBe(d);
    expect(f.reminder).toBe("1d");
  });
});
