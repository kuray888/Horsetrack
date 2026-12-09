import { describe, expect, it } from "vitest";
import { EMERGENCY_SIGNS, VITAL_RANGES, emergencyVets, vetFromPicked } from "./emergency";
import type { Contact } from "@/extras/model";

const contact = (patch: Partial<Contact>): Contact => ({
  id: "c",
  name: "Dr Martin",
  role: "veto",
  phone: "06 12 34 56 78",
  email: "",
  notes: "",
  updatedAt: "2026-12-01T00:00:00Z",
  ...patch,
});

describe("page Urgence (1.4.0)", () => {
  it("propose les vétérinaires du carnet qui ont un numéro, en premier", () => {
    const vets = emergencyVets([
      contact({ id: "m", role: "marechal", name: "Paul" }),
      contact({ id: "v1", name: "Dr Sans Numéro", phone: "" }),
      contact({ id: "v2", name: "Dr Martin" }),
    ]);
    expect(vets).toEqual([{ id: "v2", name: "Dr Martin", tel: "tel:0612345678" }]);
  });

  it("aucun vétérinaire : liste vide (l'écran propose d'en ajouter un)", () => {
    expect(emergencyVets([])).toEqual([]);
  });

  it("les signes à surveiller ont chacun un titre et une description, sans traitement", () => {
    expect(EMERGENCY_SIGNS.length).toBeGreaterThanOrEqual(8);
    for (const s of EMERGENCY_SIGNS) {
      expect(s.title.length).toBeGreaterThan(3);
      expect(s.description.length).toBeGreaterThan(15);
      expect(s.description).not.toMatch(/donne(r)? (du|de la|un) |mg|dose|injecte/i);
    }
  });

  it("chaque signe a son pictogramme, tous différents (la page se parcourt d'un coup d'œil)", () => {
    const icons = EMERGENCY_SIGNS.map((s) => s.icon);
    expect(icons.every((i) => typeof i === "string" && i.length > 0)).toBe(true);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it("les repères au repos sont les valeurs usuelles d'un cheval adulte", () => {
    expect(VITAL_RANGES.temperature).toEqual({ min: 37.5, max: 38.5 });
    expect(VITAL_RANGES.pulse).toEqual({ min: 28, max: 44 });
  });
});

describe("vétérinaire choisi dans les contacts de l'iPhone", () => {
  it("garde le nom et le premier numéro appelable", () => {
    expect(vetFromPicked({ givenName: "Claire", familyName: "Martin", phones: [{ number: "" }, { number: "06 12 34 56 78" }] })).toEqual({
      name: "Claire Martin",
      phone: "06 12 34 56 78",
    });
  });
  it("sans numéro : rien ; sans nom : la clinique, sinon « Mon vétérinaire »", () => {
    expect(vetFromPicked({ fullName: "Dr Paul", phones: [] })).toBeNull();
    expect(vetFromPicked({ company: "Clinique du Lac", phones: [{ number: "0102030405" }] })?.name).toBe("Clinique du Lac");
    expect(vetFromPicked({ phones: [{ number: "0102030405" }] })?.name).toBe("Mon vétérinaire");
  });
});
