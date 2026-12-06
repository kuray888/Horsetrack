/**
 * Cartes d'aide de l'Accueil (décision du 2026-11-30) : une seule à la fois,
 * pour que l'Accueil reste court.
 * Ordre : notifications (le levier de rétention), puis météo à activer,
 * puis conseil du jour. La météo déjà active n'est pas une carte d'aide :
 * elle s'affiche toujours. Le bilan de la semaine ne s'affiche que s'il
 * dit quelque chose (« Aujourd'hui » dit déjà qu'il n'y a rien de prévu).
 */
export function homeHelpCards(input: {
  /** La carte « Ne rate rien » est proposée. */
  notificationPrompt: boolean;
  /** La météo n'est pas encore activée et peut l'être. */
  weatherSetup: boolean;
  weekSessions: number;
  streakWeeks: number;
}): { weatherSetup: boolean; dailyTip: boolean; weekRecap: boolean } {
  return {
    weatherSetup: input.weatherSetup && !input.notificationPrompt,
    dailyTip: !input.notificationPrompt && !input.weatherSetup,
    weekRecap: input.weekSessions > 0 || input.streakWeeks > 0,
  };
}
