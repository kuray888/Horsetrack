import { t } from "@/i18n";

/**
 * Bulles d'aide des onglets (1.4.0) : la première fois qu'on ouvre un
 * onglet, une phrase dit à quoi il sert ; fermée, plus jamais. Non
 * bloquantes, une à la fois (un onglet). Logique pure, testée ; magasin
 * dans tabTipsStore.ts.
 */
export type TabKey = "today" | "chevaux" | "coaching" | "planning" | "profile";

export const TAB_TIPS: Record<TabKey, { icon: string; text: () => string }> = {
  today: { icon: "home-heart", text: () => t("Ici, la semaine de ton cheval et ce qui t'attend aujourd'hui. Le « + » note tout en deux touchers.") },
  chevaux: { icon: "horse-variant", text: () => t("Sa fiche : sa santé, ses papiers, son flot de la saison, ses badges, et l'Urgence pour appeler le vétérinaire, même sans connexion.") },
  coaching: { icon: "whistle", text: () => t("Gin, ton coach : sa semaine préparée, les exercices animés, et une question quand tu veux.") },
  planning: { icon: "calendar-week", text: () => t("Ses séances et ses soins à venir. « Planifier ma semaine » prépare sa semaine pour toi.") },
  profile: { icon: "account-circle-outline", text: () => t("Tes réglages, ton abonnement, et inviter ton équipe autour de ton cheval.") },
};

/** `enabled` : allumé à la fin de l'onboarding (useFinishOnboarding) ; un
 * compte existant qui met l'app à jour ne voit aucune bulle. */
export type TipsState = { loaded: boolean; enabled: boolean; seen: string[] };

/** Les bulles attendent la fin de la visite d'accueil (jamais deux à la fois). */
export function shouldShowTabTip(state: TipsState, tab: TabKey): boolean {
  return state.loaded && state.enabled && state.seen.includes("welcome") && !state.seen.includes(tab);
}

/** Visite d'accueil (1.4.0) : 4 écrans, une fois, à l'arrivée après
 * l'onboarding — les grandes lignes de l'app, avant les bulles des onglets. */
export function shouldShowWelcome(state: TipsState): boolean {
  return state.loaded && state.enabled && !state.seen.includes("welcome");
}

export type WelcomeSlide = { icon: string; title: string; text: string };

export function welcomeSlides(horseName: string | null): WelcomeSlide[] {
  const name = horseName?.trim() || t("ton cheval");
  return [
    {
      icon: "calendar-heart",
      title: t("La semaine de {name}", { name }),
      text: t("Chaque semaine, trois besoins : bouger, soigner, un moment à deux. Une semaine active ajoute un ruban à son flot."),
    },
    {
      icon: "plus-circle-outline",
      title: t("Tout se note en deux touchers"),
      text: t("Le « + » enregistre une séance, un soin, une dépense ou un souvenir. Les rappels arrivent avant chaque soin."),
    },
    {
      icon: "headphones",
      title: t("Sa semaine préparée"),
      text: t("« Planifier ma semaine » prépare ses séances pour tes jours et sa forme. Suis-les pas à pas, même à l'écoute."),
    },
    {
      icon: "medal-outline",
      title: t("Flot, badges et série"),
      text: t("Bronze, argent, or chaque saison, des badges à débloquer, et ta série de semaines. Un jour de repos compte aussi."),
    },
  ];
}

/** Ordre des onglets dans la barre (cf. app/(tabs)/_layout.tsx). */
export const TAB_ORDER: readonly TabKey[] = ["today", "chevaux", "coaching", "planning", "profile"];

/**
 * Centre de l'onglet `index` dans la barre native d'iOS (pilule flottante
 * sur ~90 % de la largeur, posée sur la zone de sécurité du bas), pour la
 * visite de Gin. Mesuré sur iPhone 17 Pro : pilule de 5,2 % à 94,8 % de la
 * largeur, icônes à 17 pt au-dessus de la zone de sécurité. Pur, testé.
 */
export function tabAnchor(index: number, screen: { width: number; height: number }, bottomInset: number): { x: number; y: number } {
  const left = screen.width * 0.052;
  const slot = (screen.width * 0.896) / TAB_ORDER.length;
  return { x: Math.round(left + slot * (index + 0.5)), y: Math.round(screen.height - bottomInset - 17) };
}
