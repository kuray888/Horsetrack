/**
 * Interrupteurs de fonctionnalités livrées côté serveur mais pas encore
 * ouvertes dans l'app.
 *
 * `PRO_ENABLED` : Écurie Pro (achat, vue écurie, créneaux, tâches, frais,
 * rapport du mois). La 1.2.0 part avec Premium seul : la base, l'API et
 * l'espace /gestion restent en place, mais aucun écran de l'app ne propose ni
 * n'ouvre Pro. Aucun abonné existant n'y perd quoi que ce soit : tout ce qui
 * est caché est nouveau. Pour ouvrir Pro (docs/ecurie-pro.md), passer à true.
 */
export const PRO_ENABLED = false;

/**
 * Cheval vivant (cf. horses/livingHorse.ts) : ÉTEINT (décision du 2026-12-02 :
 * pas assez abouti pour sortir, la refonte part sans lui). Éteint aussi les
 * bravos, l'écran « Le coin de … » et l'écran « la robe » de l'onboarding. En développement, `EXPO_PUBLIC_DEV_LIVING_HORSE=1` l'affiche.
 */
export const LIVING_HORSE_ENABLED: boolean =
  false || (typeof __DEV__ !== "undefined" && __DEV__ && process.env.EXPO_PUBLIC_DEV_LIVING_HORSE === "1");

/** « Bravo » sur les séances et souvenirs d'un cheval partagé, et bravos
 * reçus sur la carte du cheval (cf. community/bravo.ts) : allumés avec le
 * cheval vivant. */
export const TEAM_BRAVO_ENABLED = LIVING_HORSE_ENABLED;

/** Souvenirs « Il y a un an… » sur l'Accueil (cf. agenda/memories.ts) :
 * allumés seuls en 1.4.0, indépendamment du cheval vivant. */
export const MEMORIES_ENABLED = true;

/** « Scanner un document » dans « + » de l'Accueil (1.4.0, cf.
 * scan/useScanFlow.tsx). Le serveur a son propre interrupteur
 * (SCAN_ENABLED), éteint tant que la confidentialité n'est pas à jour :
 * passer ceci à false retire le bouton du build si la partie juridique n'est
 * pas prête à la soumission. */
export const SCAN_ENABLED = true;
