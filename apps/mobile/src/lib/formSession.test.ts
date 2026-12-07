import { describe, expect, it } from "vitest";
import { endFormSession, formScreen, markFormSaved, sheetKind, startFormSession } from "./formSession";

describe("formSession", () => {
  it("enregistré : completed, avec la durée", () => {
    startFormSession("depense", 1_000);
    markFormSaved();
    expect(endFormSession(13_400)).toEqual({ kind: "depense", outcome: "completed", seconds: 12 });
  });

  it("fermé sans enregistrer : abandoned", () => {
    startFormSession("seance", 0);
    expect(endFormSession(5_000)?.outcome).toBe("abandoned");
  });

  it("un enregistrement hors session ne compte pas pour la suivante", () => {
    markFormSaved();
    startFormSession("journal", 0);
    expect(endFormSession(0)?.outcome).toBe("abandoned");
    expect(endFormSession(0)).toBeNull();
  });
});

describe("sheetKind", () => {
  it("création : le type ; modification : rien", () => {
    expect(sheetKind({ appointment: true, editing: false })).toBe("rendez_vous");
    expect(sheetKind({ expense: true, editing: true })).toBeUndefined();
    expect(sheetKind({ editing: false })).toBeUndefined();
  });
});

describe("formScreen", () => {
  it("chemin de la route sans les groupes ni les identifiants", () => {
    expect(formScreen(["(tabs)", "today"])).toBe("today");
    expect(formScreen(["horse", "[id]", "sante"])).toBe("horse/[id]/sante");
  });

  it("aucun segment : unknown", () => {
    expect(formScreen([])).toBe("unknown");
  });
});
