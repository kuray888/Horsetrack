import { activeSeconds, currentSpeedKmh, summarizeRide, type RidePause, type RidePoint } from "@/rides/rideMath";

/**
 * Ce que montre la Live Activity de la séance en direct (lib/guidedActivity.ts) :
 * le chrono (début « effectif », qui avance seul côté iOS), la distance et la
 * vitesse du moment. Sans GPS : le chrono seul. En pause : vitesse masquée,
 * temps figé. Pur, testé.
 */
export function rideActivityState(
  d: { startedAt: number; pauses: RidePause[]; points: RidePoint[]; gps: boolean },
  paused: boolean,
  now: number
) {
  const elapsed = activeSeconds(d.startedAt, d.pauses, now);
  return {
    startedAt: now - elapsed * 1000,
    paused,
    elapsed,
    distanceKm: d.gps ? Math.round(summarizeRide(d.points, d.pauses, d.startedAt, now).distanceMeters / 100) / 10 : null,
    speedKmh: d.gps && !paused && d.points.length > 0 ? Math.round(currentSpeedKmh(d.points)) : null,
  };
}
