import { describe, expect, it } from "vitest";
import { COACH_SYSTEM_PROMPT } from "./prompts";

describe("prompt du coach", () => {
  it("donne les noms des écrans dans les deux langues (« Santé » apparaissait dans les réponses en anglais)", () => {
    const line = COACH_SYSTEM_PROMPT.split("\n").find((l) => l.includes("not recorded in the app")) ?? "";
    expect(line).toContain("Santé");
    expect(line).toContain("Health");
  });
});
