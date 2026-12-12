import { clearHorseTeams } from "@/horses/team";
import { clearProgramGoals } from "@/coach/programGoalStore";
import { clearGestures } from "@/horses/gestureStore";
import { clearCoachAvailability } from "@/coach/availabilityStore";
import { clearHorseOwnerPremium } from "@/subscription/useHorsePremium";
import { clearProgramBlocks } from "@/coach/programHistoryStore";
import { clearCheckIns } from "@/today/checkInStore";
import { cancelAccountReminders } from "@/lib/accountReminders";
import { clearWeekNeeds } from "@/today/weekNeedsStore";
import { clearSlots } from "@/planning/slotsStore";
import { clearFees } from "@/fees/feesStore";
import { clearTasks } from "@/tasks/tasksStore";

/**
 * Données qui ne vivent que sur l'appareil, ou que le téléphone garde en plus du compte (équipes, gestes, ressenti du jour,
 * prénom, séance offerte, rappels du matin et de la couverture, créneaux…) :
 * à vider quand l'appareil change de compte. UNE seule liste pour la
 * connexion, l'inscription et la suppression du compte : elles avaient
 * divergé, et l'inscription d'un nouveau compte héritait du prénom, de la
 * séance offerte déjà « utilisée » et des rappels activés par le précédent.
 */
export function purgeDeviceOnlyData(): Promise<unknown> {
  return Promise.all([
    // Équipes des chevaux partagés : données d'autres personnes.
    clearHorseTeams(),
    clearGestures(),
    clearWeekNeeds(),
    clearCoachAvailability(),
    clearProgramBlocks(),
    clearHorseOwnerPremium(),
    clearCheckIns(),
    clearProgramGoals(),
    cancelAccountReminders(),
    clearSlots(),
    clearFees(),
    clearTasks(),
  ]);
}
