import { describe, expect, it } from "vitest";
import { emergencySheetText } from "./emergencySheet";

const horse = { name: "Recette", sex: "MARE" as const, birthYear: 2016, coat: "Bai", breed: "Selle français", healthConditions: ["Asthme équin"] };
const identity = { sire: "25012345K", ueln: "", microchip: "250259700000001", insurer: "Equi-Assur", insurancePolicy: "AB123", stable: "Écurie du Lac" };

describe("fiche d'urgence à partager (gratuite, sans connexion)", () => {
  it("l'essentiel pour qui s'occupe du cheval, sans ligne vide", () => {
    const text = emergencySheetText({ horse, identity, feedingNotes: "Allergique à la luzerne", vet: { name: "Dr Martin", phone: "06 12 34 56 78" }, now: new Date(2026, 11, 9) });
    expect(text).toContain("Recette");
    expect(text).toContain("10 ans");
    expect(text).toContain("Dr Martin");
    expect(text).toContain("06 12 34 56 78");
    expect(text).toContain("250259700000001");
    expect(text).toContain("Allergique à la luzerne");
    expect(text).toContain("Asthme équin");
    expect(text).toContain("37,5");
    expect(text).not.toMatch(/: \n|: $/m);
    expect(text).not.toContain("UELN");
  });
  it("sans vétérinaire ni identité : le reste, et le 112 pour une personne", () => {
    const text = emergencySheetText({ horse: { ...horse, healthConditions: [] }, identity: null, feedingNotes: "", vet: null, now: new Date(2026, 11, 9) });
    expect(text).toContain("112");
    expect(text).not.toContain("Transpondeur");
  });
});
