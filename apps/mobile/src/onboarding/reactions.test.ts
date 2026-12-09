import { describe, expect, it } from "vitest";
import { nameReaction, needsReaction, scheduleReaction, statusReaction } from "./reactions";

describe("réactions de l'onboarding (1.4.0)", () => {
  it("le nom : une réaction seulement s'il est donné", () => {
    expect(nameReaction("  Floy ")).toBe("Enchanté, Floy !");
    expect(nameReaction("  ")).toBeNull();
  });

  it("son état : une phrase par réponse, jamais un diagnostic", () => {
    expect(statusReaction("fit", "Floy")).toContain("Floy");
    expect(statusReaction("reopening", "Floy")).toContain("doucement");
    expect(statusReaction("injured", "Floy")).toContain("vétérinaire");
    expect(statusReaction("resting", "Floy")).toContain("Floy");
    expect(statusReaction(null, "Floy")).toBeNull();
  });

  it("ses jours : le rythme dit simplement, et du repos si on monte tous les jours", () => {
    expect(scheduleReaction([], "Floy")).toBeNull();
    expect(scheduleReaction([2], "Floy")).toBe("1 jour par semaine : de quoi garder Floy en mouvement.");
    expect(scheduleReaction([1, 3, 5], "Floy")).toBe("3 jours par semaine : un bon rythme pour Floy.");
    expect(scheduleReaction([1, 2, 3, 4, 5, 6], "Floy")).toContain("repos");
  });

  it("l'écran des besoins réagit aux jours quand le coach peut préparer ses séances, sinon à son état", () => {
    expect(needsReaction({ status: "fit", weekdays: [1, 3, 5], name: "Floy" })).toBe(scheduleReaction([1, 3, 5], "Floy"));
    expect(needsReaction({ status: "injured", weekdays: [], name: "Floy" })).toBe(statusReaction("injured", "Floy"));
    expect(needsReaction({ status: null, weekdays: [], name: "Floy" })).toBeNull();
  });
});
