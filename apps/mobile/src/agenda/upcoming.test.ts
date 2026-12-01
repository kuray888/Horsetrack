import { describe, expect, it } from "vitest";
import type { Appointment } from "@/agenda/store";
import { findNextDue, isDueCovered } from "./upcoming";

const appt = (id: string, horseId: string, type: string, date: Date, nextDueDate: Date | null = null) =>
  ({ id, horseId, type, date, nextDueDate }) as unknown as Appointment;

const TODAY = new Date(2026, 11, 1);

describe("échéance de soin couverte", () => {
  const oldFerrure = appt("a", "gin", "marechal", new Date(2026, 9, 27), new Date(2026, 11, 8));

  it("l'échéance reste affichée tant que rien n'est prévu", () => {
    expect(findNextDue([oldFerrure], "gin", TODAY)?.id).toBe("a");
  });

  it("une ferrure déjà planifiée (même avant l'échéance) couvre l'échéance", () => {
    const planned = appt("b", "gin", "marechal", new Date(2026, 11, 2, 13));
    expect(isDueCovered(oldFerrure, [oldFerrure, planned])).toBe(true);
    expect(findNextDue([oldFerrure, planned], "gin", TODAY)).toBeNull();
  });

  it("un autre type ou un autre cheval ne couvre pas", () => {
    const veto = appt("c", "gin", "veto", new Date(2026, 11, 2));
    const otherHorse = appt("d", "floy", "marechal", new Date(2026, 11, 2));
    expect(findNextDue([oldFerrure, veto, otherHorse], "gin", TODAY)?.id).toBe("a");
  });
});
