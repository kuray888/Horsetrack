import { describe, expect, it } from "vitest";
import { isSandboxCustomer } from "./sandbox";

describe("isSandboxCustomer", () => {
  it("droit actif obtenu en sandbox (TestFlight, compte de test) : vrai", () => {
    expect(isSandboxCustomer({ entitlements: { active: { premium: { isSandbox: true } } } })).toBe(true);
  });

  it("achat réel : faux", () => {
    expect(isSandboxCustomer({ entitlements: { active: { premium: { isSandbox: false } } } })).toBe(false);
  });

  it("aucun droit actif : faux", () => {
    expect(isSandboxCustomer({ entitlements: { active: {} } })).toBe(false);
  });
});
