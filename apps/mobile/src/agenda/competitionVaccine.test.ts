import { describe, expect, it } from "vitest";
import { competitionVaccineCheck } from "./competitionVaccine";

const now = new Date(2026, 11, 9);
const show = new Date(2027, 0, 20);

describe("vaccin avant un concours", () => {
  it("aucun vaccin noté : à vérifier", () => {
    expect(competitionVaccineCheck(show, [], now)?.tone).toBe("warn");
  });
  it("plus d'un an avant le concours : à vérifier", () => {
    expect(competitionVaccineCheck(show, [new Date(2025, 11, 1)], now)?.tone).toBe("warn");
  });
  it("vaccin récent : bon signe, le livret fait foi", () => {
    const c = competitionVaccineCheck(show, [new Date(2025, 11, 1), new Date(2026, 5, 1)], now);
    expect(c?.tone).toBe("ok");
    expect(c?.text).toContain("livret");
  });
  it("un vaccin prévu après le concours ne compte pas ; concours passé : rien", () => {
    expect(competitionVaccineCheck(show, [new Date(2027, 1, 1)], now)?.tone).toBe("warn");
    expect(competitionVaccineCheck(new Date(2026, 10, 1), [], now)).toBeNull();
  });
});
