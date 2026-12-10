import { describe, expect, it } from "vitest";
import { horsePremium } from "./horsePremium";

describe("Premium pour ce cheval", () => {
  it("le cavalier Premium : oui, sur tous ses chevaux", () => expect(horsePremium({ ownPremium: true, shared: false, ownerPremium: null })).toBe(true));
  it("cheval partagé, propriétaire Premium : l'équipe en profite", () => expect(horsePremium({ ownPremium: false, shared: true, ownerPremium: true })).toBe(true));
  it("cheval partagé, propriétaire gratuit ou inconnu (hors ligne) : non", () => {
    expect(horsePremium({ ownPremium: false, shared: true, ownerPremium: false })).toBe(false);
    expect(horsePremium({ ownPremium: false, shared: true, ownerPremium: null })).toBe(false);
  });
  it("son propre cheval : seulement son abonnement", () => expect(horsePremium({ ownPremium: false, shared: false, ownerPremium: true })).toBe(false));
});
