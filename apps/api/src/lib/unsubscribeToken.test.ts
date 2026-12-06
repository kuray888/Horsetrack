import { describe, expect, it } from "vitest";
import { unsubscribeToken, unsubscribeTokenValid } from "./unsubscribeToken";

describe("unsubscribeToken", () => {
  it("valide pour le bon compte, refusé pour un autre ou sans secret", () => {
    const token = unsubscribeToken("u1", "secret");
    expect(unsubscribeTokenValid("u1", token, "secret")).toBe(true);
    expect(unsubscribeTokenValid("u2", token, "secret")).toBe(false);
    expect(unsubscribeTokenValid("u1", token, undefined)).toBe(false);
    expect(unsubscribeTokenValid("u1", "faux", "secret")).toBe(false);
  });
});
