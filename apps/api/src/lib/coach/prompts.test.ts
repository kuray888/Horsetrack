import { describe, expect, it } from "vitest";
import { COACH_SYSTEM_PROMPT } from "./prompts";

describe("prompt du coach", () => {
  it("donne les noms des écrans dans les deux langues (« Santé » apparaissait dans les réponses en anglais)", () => {
    const line = COACH_SYSTEM_PROMPT.split("\n").find((l) => l.includes("not recorded in the app")) ?? "";
    expect(line).toContain("Santé");
    expect(line).toContain("Health");
  });

  it("répond aussi aux questions d'équitation, avec une base de connaissances (1.4.0)", () => {
    expect(COACH_SYSTEM_PROMPT).toContain("Horsemanship knowledge");
    expect(COACH_SYSTEM_PROMPT).toMatch(/training scale/i);
    expect(COACH_SYSTEM_PROMPT).toMatch(/rest day/i);
    expect(COACH_SYSTEM_PROMPT).toMatch(/general riding/i);
  });

  it("reste un coach, jamais un vétérinaire : la règle médicale est toujours là", () => {
    expect(COACH_SYSTEM_PROMPT).toContain("You are not a veterinarian");
    expect(COACH_SYSTEM_PROMPT).toMatch(/never a substitute for the vet/i);
  });

  it("reste figé (mis en cache) : ni date ni donnée variable", () => {
    expect(COACH_SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("répond à toute question du monde équestre, sans inventer, sources d'une liste fermée (décision du 2026-12-11)", () => {
    expect(COACH_SYSTEM_PROMPT).toMatch(/equestrian world/);
    expect(COACH_SYSTEM_PROMPT).toMatch(/Never invent a name, a date, a result or a figure/);
    for (const id of ["fei", "bhs", "aaep"]) expect(COACH_SYSTEM_PROMPT).toContain(`"${id}"`);
  });
});
