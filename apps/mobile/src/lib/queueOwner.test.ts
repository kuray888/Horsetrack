import { describe, expect, it } from "vitest";
import { mayReplayQueue } from "./queueOwner";

describe("file d'écritures : seulement pour le compte propriétaire des données", () => {
  it("même compte : rejouée", () => expect(mayReplayQueue("u1", "u1")).toBe(true));
  it("déconnecté : gardée pour le retour du compte", () => {
    expect(mayReplayQueue(null, "u1")).toBe(false);
    expect(mayReplayQueue(undefined, "u1")).toBe(false);
  });
  it("autre compte connecté : jamais envoyée sous son identité", () => expect(mayReplayQueue("u2", "u1")).toBe(false));
  it("propriétaire inconnu : on n'envoie pas", () => expect(mayReplayQueue("u1", null)).toBe(false));
});
