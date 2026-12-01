import { describe, expect, it } from "vitest";
import { findNavigatorWith } from "./navStateLookup";

describe("findNavigatorWith", () => {
  it("trouve la pile racine qui contient les onglets, même sous un navigateur enveloppe", () => {
    const state = {
      key: "wrap",
      routeNames: ["__root"],
      routes: [
        {
          state: {
            key: "root",
            routeNames: ["index", "(auth)", "(onboarding)", "(tabs)"],
            routes: [{ state: { key: "onb", routeNames: ["welcome"], routes: [] } }, { state: { key: "auth", routeNames: ["login"], routes: [] } }],
          },
        },
      ],
    };
    expect(findNavigatorWith(state, "(tabs)")?.key).toBe("root");
  });

  it("rien quand l'écran n'existe pas ou sans état", () => {
    expect(findNavigatorWith({ key: "a", routeNames: ["x"], routes: [] }, "(tabs)")).toBeNull();
    expect(findNavigatorWith(undefined, "(tabs)")).toBeNull();
  });
});
