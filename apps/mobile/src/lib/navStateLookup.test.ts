import { describe, expect, it } from "vitest";
import { StackRouter } from "expo-router/build/react-navigation/routers";
import { findNavigatorWith, onlyRouteIs, rootResetAction } from "./navStateLookup";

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

  it("le vrai routeur de pile accepte le RESET : il ne reste que les onglets", () => {
    const routeNames = ["index", "(auth)", "(onboarding)", "(tabs)"];
    const router = StackRouter({});
    const state = {
      stale: false as const,
      type: "stack" as const,
      key: "root",
      index: 1,
      routeNames,
      preloadedRoutes: [],
      routes: [
        { key: "onb-1", name: "(onboarding)" },
        { key: "auth-1", name: "(auth)" },
      ],
    };
    const next = router.getStateForAction(state, rootResetAction("root") as never, {
      routeNames,
      routeParamList: {},
      routeGetIdList: {},
    });
    expect(next).not.toBeNull();
    expect(onlyRouteIs(next as never, "(tabs)")).toBe(true);
  });
});
