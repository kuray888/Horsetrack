import { describe, expect, it } from "vitest";
import { resumeWorkPatch } from "./resumeWork";

const injury = (recoveryStatus: "IN_PROGRESS" | "ONGOING" | "RECOVERED") => ({ id: recoveryStatus, type: "Tendinite", occurredAt: null, recoveryStatus, note: "" });

describe("« Il reprend le travail » (cheval blessé ou au repos)", () => {
  it("blessure en cours : passe « à surveiller », le cheval est en reprise", () => {
    const p = resumeWorkPatch({ fitnessLevel: null, injuries: [injury("IN_PROGRESS"), injury("RECOVERED")] });
    expect(p.fitnessLevel).toBe("REOPENING");
    expect(p.injuries.map((i) => i.recoveryStatus)).toEqual(["ONGOING", "RECOVERED"]);
  });

  it("au repos : en reprise, les blessures ne bougent pas", () => {
    const p = resumeWorkPatch({ fitnessLevel: "RESTING", injuries: [injury("ONGOING")] });
    expect(p.fitnessLevel).toBe("REOPENING");
    expect(p.injuries[0].recoveryStatus).toBe("ONGOING");
  });
});
