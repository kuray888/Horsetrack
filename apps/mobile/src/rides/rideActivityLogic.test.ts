import { describe, expect, it } from "vitest";
import { rideActivityState } from "./rideActivityLogic";

const T0 = 1_700_000_000_000;
const p = (sec: number, lat: number) => ({ t: T0 + sec * 1000, lat, lng: 2, speed: null, acc: 5 });

describe("Live Activity de la séance en direct", () => {
  it("le chrono part du début effectif : les pauses ne comptent pas", () => {
    const s = rideActivityState({ startedAt: T0, pauses: [{ start: T0 + 60_000, end: T0 + 120_000 }], points: [], gps: false }, false, T0 + 300_000);
    expect(s.elapsed).toBe(240);
    expect(s.startedAt).toBe(T0 + 60_000);
    expect(s.distanceKm).toBeNull();
    expect(s.speedKmh).toBeNull();
  });

  it("avec GPS : distance au dixième de km ; vitesse masquée en pause", () => {
    const points = [p(0, 48.0), p(60, 48.009)];
    const running = rideActivityState({ startedAt: T0, pauses: [], points, gps: true }, false, T0 + 60_000);
    expect(running.distanceKm).toBe(1);
    expect(running.speedKmh).toBeGreaterThan(50);
    expect(rideActivityState({ startedAt: T0, pauses: [], points, gps: true }, true, T0 + 60_000).speedKmh).toBeNull();
  });
});
