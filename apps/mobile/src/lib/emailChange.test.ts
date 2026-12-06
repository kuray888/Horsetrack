import { describe, expect, it } from "vitest";
import { emailChangeProblem, normalizeEmail } from "./emailChange";

describe("emailChangeProblem (Profil > Compte > Changer d'adresse e-mail)", () => {
  it("accepte une nouvelle adresse valide", () => {
    expect(emailChangeProblem("ancienne@exemple.fr", "nouvelle@exemple.fr")).toBeNull();
  });

  it("dit ce qui manque au lieu de griser le bouton", () => {
    expect(emailChangeProblem("a@b.fr", "  ")).toBe("empty");
    expect(emailChangeProblem("a@b.fr", "pas-une-adresse")).toBe("invalid");
    expect(emailChangeProblem("a@b.fr", "a@b")).toBe("invalid");
  });

  it("refuse la même adresse, sans tenir compte des majuscules ni des espaces", () => {
    expect(emailChangeProblem("Moi@Exemple.fr", " moi@exemple.FR ")).toBe("same");
  });

  it("normalise l'adresse envoyée", () => {
    expect(normalizeEmail("  Moi@Exemple.FR ")).toBe("moi@exemple.fr");
  });
});
