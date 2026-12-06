import { HEALTH_APPOINTMENT_TYPES } from "@/lib/progress";
import type { Category } from "@/today/homeDashboard";

/**
 * Catégorie (charte Indigo Lin) d'une séance ou d'un rendez-vous : la même
 * couleur pour la même chose partout (Accueil, Planning, Journal). Pur, testé.
 */
export function categoryOfSession(activityType: string): Category {
  return activityType === "repos" ? "repos" : "seance";
}

export function categoryOfAppointment(type: string): Category {
  return HEALTH_APPOINTMENT_TYPES.has(type) ? "soin" : "planning";
}
