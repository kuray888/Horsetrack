import { describe, expect, it } from "vitest";
import { nudgeDateAt } from "./trialNudgeLogic";

const start = new Date(2027, 0, 10, 9, 0);

describe("relances d'activation de l'essai", () => {
  it("J+n à 18 h", () => {
    const at = nudgeDateAt(start, 5, new Date(2027, 0, 10, 10, 0))!;
    expect([at.getDate(), at.getHours()]).toEqual([15, 18]);
  });
  it("rien si le jour est passé", () => {
    expect(nudgeDateAt(start, 1, new Date(2027, 0, 11, 19, 0))).toBeNull();
  });
  it("rien après la fin de l'essai", () => {
    expect(nudgeDateAt(start, 5, new Date(2027, 0, 10, 10, 0), new Date(2027, 0, 14))).toBeNull();
  });
});
