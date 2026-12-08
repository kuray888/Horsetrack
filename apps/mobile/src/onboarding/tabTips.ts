import { t } from "@/i18n";

/**
 * Bulles d'aide des onglets (1.4.0) : la première fois qu'on ouvre un
 * onglet, une phrase dit à quoi il sert ; fermée, plus jamais. Non
 * bloquantes, une à la fois (un onglet). Logique pure, testée ; magasin
 * dans tabTipsStore.ts.
 */
export type TabKey = "today" | "chevaux" | "planning" | "journal" | "profile";

export const TAB_TIPS: Record<TabKey, { icon: string; text: () => string }> = {
  today: { icon: "home-heart", text: () => t("Ici, la semaine de ton cheval et ce qui t'attend aujourd'hui. Le « + » note tout en deux touchers.") },
  chevaux: { icon: "horse-variant", text: () => t("Sa fiche : sa santé, ses papiers, son flot de la saison et ses badges.") },
  planning: { icon: "calendar-week", text: () => t("Ses séances et ses soins à venir. « Planifier ma semaine » prépare sa semaine pour toi.") },
  journal: { icon: "notebook-outline", text: () => t("Ses souvenirs et tes notes, jour après jour : son carnet de vie.") },
  profile: { icon: "account-circle-outline", text: () => t("Tes réglages, ton abonnement, et inviter ton équipe autour de ton cheval.") },
};

/** `enabled` : allumé à la fin de l'onboarding (useFinishOnboarding) ; un
 * compte existant qui met l'app à jour ne voit aucune bulle. */
export function shouldShowTabTip(state: { loaded: boolean; enabled: boolean; seen: string[] }, tab: TabKey): boolean {
  return state.loaded && state.enabled && !state.seen.includes(tab);
}
