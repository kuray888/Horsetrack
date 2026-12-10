/**
 * Cartes d'aide de l'Accueil (décision du 2026-11-30) : une seule à la fois,
 * pour que l'Accueil reste court.
 * Ordre : la bulle d'aide de l'Accueil (une seule fois, compte qui vient de
 * finir l'onboarding, 1.4.0), puis notifications (le levier de rétention),
 * puis le bilan d'un bloc de programme terminé, puis météo à activer, puis conseil du jour. La météo déjà active n'est pas une carte d'aide :
 * elle s'affiche toujours. Le bilan de la semaine ne s'affiche que s'il
 * dit quelque chose (« Aujourd'hui » dit déjà qu'il n'y a rien de prévu).
 */
export function homeHelpCards(input: {
  /** La bulle d'aide de l'Accueil est à montrer (onboarding/tabTips.ts). */
  tabTip: boolean;
  /** La carte « Ne rate rien » est proposée. */
  notificationPrompt: boolean;
  /** La météo n'est pas encore activée et peut l'être. */
  weatherSetup: boolean;
  weekSessions: number;
  streakWeeks: number;
  /** « Ton avis » est dû (feedbackCardDue). */
  feedback?: boolean;
  /** Un bloc de programme est fini et son bilan pas encore ouvert (1.4.0). */
  blockSummary?: boolean;
}): { tabTip: boolean; notificationPrompt: boolean; weatherSetup: boolean; dailyTip: boolean; weekRecap: boolean; feedback: boolean; blockSummary: boolean } {
  const tip = input.tabTip;
  const block = !!input.blockSummary && !input.notificationPrompt && !tip;
  return {
    tabTip: tip,
    notificationPrompt: input.notificationPrompt && !tip,
    blockSummary: block,
    weatherSetup: input.weatherSetup && !input.notificationPrompt && !tip && !block,
    feedback: !!input.feedback && !input.notificationPrompt && !input.weatherSetup && !tip && !block,
    dailyTip: !input.feedback && !input.notificationPrompt && !input.weatherSetup && !tip && !block,
    weekRecap: input.weekSessions > 0 || input.streakWeeks > 0,
  };
}

/** « Ton avis » (1.4.0) : à partir du 3e jour d'usage, une seule fois
 * (répondre ou fermer la retire pour de bon). `firstSeen` : première
 * ouverture de l'Accueil sur cet appareil. */
export function feedbackCardDue(state: { firstSeen: string; done: boolean } | null, now: Date): boolean {
  if (!state || state.done) return false;
  return now.getTime() - new Date(state.firstSeen).getTime() >= 3 * 86_400_000;
}
