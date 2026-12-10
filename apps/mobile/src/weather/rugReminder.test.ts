import { describe, expect, it } from "vitest";
import { rugReminders } from "./rugReminder";
import type { WeatherHour } from "@/lib/weatherForecast";

// Mercredi 9 décembre 2026, 10 h (heure locale).
const now = new Date(2026, 11, 9, 10);
const hour = (day: number, h: number, tempC: number, precipMm = 0, windKmh = 10): WeatherHour => ({
  time: new Date(2026, 11, day, h).toISOString(),
  tempC,
  code: precipMm > 0 ? 61 : 2,
  precipMm,
  windKmh,
});
const night = (min: number, rain = 0, wind = 10) => [hour(9, 21, min + 3, rain, wind), hour(10, 3, min, rain, wind), hour(10, 7, min + 1, rain, wind)];
const day = (max: number) => [hour(10, 11, max - 2), hour(10, 14, max)];

describe("rappels de couverture (tirés de la météo, jamais un choix de couverture imposé)", () => {
  it("nuit froide : un rappel ce soir à 18 h, au nom du cheval, avec la température", () => {
    const r = rugReminders([...night(2), ...day(8)], "Recette", now);
    expect(r).toHaveLength(1);
    expect(r[0].at).toEqual(new Date(2026, 11, 9, 18));
    expect(r[0].body).toContain("Recette");
    expect(r[0].body).toContain("2 °C");
  });
  it("nuit fraîche mais pluvieuse ou très ventée : aussi", () => {
    expect(rugReminders(night(8, 2), "Recette", now)).toHaveLength(1);
    expect(rugReminders(night(7, 0, 45), "Recette", now)).toHaveLength(1);
  });
  it("nuit douce et sèche : rien", () => {
    expect(rugReminders(night(9), "Recette", now)).toEqual([]);
  });
  it("après une nuit froide, journée douce : le lendemain à 8 h, penser à la retirer", () => {
    const r = rugReminders([...night(1), ...day(16)], "Recette", now);
    expect(r.map((x) => x.at)).toEqual([new Date(2026, 11, 9, 18), new Date(2026, 11, 10, 8)]);
    expect(r[1].body).toContain("16 °C");
  });
  it("après 18 h : plus de rappel du soir pour ce soir", () => {
    expect(rugReminders(night(2), "Recette", new Date(2026, 11, 9, 19))).toEqual([]);
  });
  it("après 18 h : le rappel de 8 h du lendemain reste programmé (ouverture à froid le soir)", () => {
    const r = rugReminders([...night(1), ...day(16)], "Recette", new Date(2026, 11, 9, 20));
    expect(r.map((x) => x.id)).toEqual(["morning"]);
    expect(r[0].at).toEqual(new Date(2026, 11, 10, 8));
  });
  it("pas de prévision : rien", () => {
    expect(rugReminders(null, "Recette", now)).toEqual([]);
  });
  it("ne prescrit jamais un poids ni un type de couverture", () => {
    for (const r of rugReminders([...night(-3, 3, 50), ...day(17)], "Recette", now)) {
      expect(r.body).not.toMatch(/\b\d+\s?g\b|grammes|imperméable|polaire|séchante|tonte/i);
    }
  });
});
