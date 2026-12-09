import { describe, expect, it } from "vitest";
import { spokenLine } from "./voiceLine";

describe("Gin lit l'écran à voix haute (onboarding, bouton son)", () => {
  it("sa réaction puis la question, sans les guillemets ni les espaces en trop", () => {
    expect(spokenLine("Quel beau nom, Recette !", "Comment va Recette en ce moment ?")).toBe("Quel beau nom, Recette ! Comment va Recette en ce moment ?");
    expect(spokenLine(null, "  Quel est le nom de ton cheval ?  ")).toBe("Quel est le nom de ton cheval ?");
    expect(spokenLine("Il dit « bonjour »", "Titre")).toBe("Il dit bonjour Titre");
  });
});
