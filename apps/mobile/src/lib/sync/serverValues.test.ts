import { describe, expect, it } from "vitest";
import { competitionDisciplineFromServer, docCategoryFromServer, expenseCategoryFromServer, feelingFromServer, intensityFromServer, moodFromServer, reminderFromServer } from "./serverValues";

// Une version plus récente ajoutera des valeurs : lues ici, elles doivent
// retomber sur une valeur connue, jamais faire planter l'affichage (cf. le
// plantage de la 1.2.0 sur « MASSEUR » le 2026-11-19).
describe("valeurs relues du serveur", () => {
  it("valeurs connues : gardées (casse du serveur comprise)", () => {
    expect(docCategoryFromServer("ORDONNANCE")).toBe("ordonnance");
    expect(expenseCategoryFromServer("PENSION")).toBe("pension");
    expect(moodFromServer("GREAT")).toBe("great");
    expect(reminderFromServer("1d")).toBe("1d");
    expect(intensityFromServer("high")).toBe("high");
    expect(intensityFromServer("HIGH")).toBe("high");
    expect(feelingFromServer("ok")).toBe("OK");
    expect(feelingFromServer("HARD")).toBe("HARD");
    expect(competitionDisciplineFromServer("DRESSAGE")).toBe("DRESSAGE");
  });

  it("valeurs inconnues ou vides : repli sûr", () => {
    expect(docCategoryFromServer("CERTIFICAT")).toBe("autre");
    expect(expenseCategoryFromServer("ASSURANCE")).toBe("autre");
    expect(moodFromServer("TIRED")).toBe("good");
    expect(reminderFromServer("2d")).toBe("none");
    expect(reminderFromServer(null)).toBe("none");
    expect(intensityFromServer("extreme")).toBeNull();
    expect(feelingFromServer("GREAT")).toBeNull();
    expect(feelingFromServer(undefined)).toBeNull();
    expect(competitionDisciplineFromServer("POLO")).toBe("LEISURE");
  });
});
