import { describe, expect, it } from "vitest";
import { activeSessionBar } from "./activeSessionBarLogic";

const guided = { done: false };
const ride = { ended: false };

describe("barre « séance en cours »", () => {
  it("rien sans séance en cours", () => {
    expect(activeSessionBar({ segments: ["(tabs)", "today"], guided: null, ride: null })).toBeNull();
  });

  it("au-dessus des onglets, ou en bas d'une page", () => {
    expect(activeSessionBar({ segments: ["(tabs)", "today"], guided, ride: null })).toEqual({ kind: "guided", aboveTabs: true });
    expect(activeSessionBar({ segments: ["program"], guided: null, ride })).toEqual({ kind: "ride", aboveTabs: false });
  });

  it("jamais sur l'écran de la séance elle-même, ni à l'onboarding ou à la connexion", () => {
    expect(activeSessionBar({ segments: ["guided-session"], guided, ride: null })).toBeNull();
    expect(activeSessionBar({ segments: ["ride"], guided: null, ride })).toBeNull();
    expect(activeSessionBar({ segments: ["(onboarding)", "welcome"], guided, ride })).toBeNull();
    expect(activeSessionBar({ segments: ["(auth)", "login"], guided, ride })).toBeNull();
  });

  it("les deux à la fois : la séance guidée, sauf sur son écran où l'on voit la séance en direct", () => {
    expect(activeSessionBar({ segments: ["(tabs)", "today"], guided, ride })?.kind).toBe("guided");
    expect(activeSessionBar({ segments: ["guided-session"], guided, ride })?.kind).toBe("ride");
  });
});
