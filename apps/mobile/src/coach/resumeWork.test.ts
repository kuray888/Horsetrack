import { describe, expect, it } from "vitest";
import { resumeWorkPatch } from "./resumeWork";

const injury = (recoveryStatus: "IN_PROGRESS" | "ONGOING" | "RECOVERED") => ({ id: recoveryStatus, type: "Tendinite", occurredAt: null, recoveryStatus, note: "" });

describe("« Il reprend le travail » (cheval blessé ou au repos)", () => {
  it("blessure en cours : rétablie, le cheval en reprise (prudence temporaire, jamais « chronique » à vie)", () => {
    const p = resumeWorkPatch({ fitnessLevel: null, injuries: [injury("IN_PROGRESS"), injury("ONGOING")] });
    expect(p.fitnessLevel).toBe("REOPENING");
    // Une séquelle déjà déclarée « à surveiller » le reste ; celle en cours
    // ne le devient pas d'office (pas de saut pour toujours sans raison).
    expect(p.injuries.map((i) => i.recoveryStatus)).toEqual(["RECOVERED", "ONGOING"]);
  });

  it("au repos : en reprise, les blessures ne bougent pas", () => {
    const p = resumeWorkPatch({ fitnessLevel: "RESTING", injuries: [injury("ONGOING")] });
    expect(p.fitnessLevel).toBe("REOPENING");
    expect(p.injuries[0].recoveryStatus).toBe("ONGOING");
  });
});
