import { describe, expect, it } from "vitest";
import { activeSessionBar } from "./activeSessionBarLogic";

const guided = { done: false };
const ride = { ended: false };

describe("barre « séance en cours »", () => {
  it("rien sans séance en cours", () => {
    expect(activeSessionBar({ segments: ["(tabs)", "today"], guided: null, ride: null })).toBeNull();
  });

  it("seulement sur les pages à onglets : ailleurs elle cacherait les boutons du bas", () => {
    expect(activeSessionBar({ segments: ["(tabs)", "today"], guided, ride: null })).toEqual({ kind: "guided" });
    expect(activeSessionBar({ segments: ["(tabs)", "planning"], guided: null, ride })).toEqual({ kind: "ride" });
    expect(activeSessionBar({ segments: ["program"], guided: null, ride })).toBeNull();
    expect(activeSessionBar({ segments: ["guided-session"], guided, ride: null })).toBeNull();
    expect(activeSessionBar({ segments: ["ride"], guided: null, ride })).toBeNull();
    expect(activeSessionBar({ segments: ["(onboarding)", "welcome"], guided, ride })).toBeNull();
  });

  it("les deux à la fois : la séance guidée", () => {
    expect(activeSessionBar({ segments: ["(tabs)", "today"], guided, ride })?.kind).toBe("guided");
  });
});
