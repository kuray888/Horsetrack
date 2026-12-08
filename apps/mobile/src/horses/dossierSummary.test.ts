import { describe, expect, it } from "vitest";
import { dossierSummary } from "./dossierSummary";

describe("dossierSummary (ligne « Dossier » repliée de la fiche du cheval)", () => {
  it("sans document : dit ce qu'on y trouve", () => {
    expect(dossierSummary(0)).toBe("Documents, identité, contacts");
  });

  it("avec des documents : leur nombre d'abord", () => {
    expect(dossierSummary(1)).toBe("1 document · identité, contacts");
    expect(dossierSummary(3)).toBe("3 documents · identité, contacts");
  });
});
