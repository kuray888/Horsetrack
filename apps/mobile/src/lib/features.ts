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
 * Cheval vivant (1.5.0, cf. horses/livingHorse.ts) : livré éteint dans la
 * 1.4.x. En développement, `EXPO_PUBLIC_DEV_LIVING_HORSE=1` l'affiche pour le
 * vérifier sur simulateur.
 */
export const LIVING_HORSE_ENABLED = false || (__DEV__ && process.env.EXPO_PUBLIC_DEV_LIVING_HORSE === "1");

/** « Bravo » sur les séances et souvenirs d'un cheval partagé, et bravos
 * reçus sur la carte du cheval (cf. community/bravo.ts) : allumés avec le
 * cheval vivant. */
export const TEAM_BRAVO_ENABLED = LIVING_HORSE_ENABLED;

/** Souvenirs « Il y a un an… » sur l'Accueil (cf. agenda/memories.ts) :
 * allumés avec le cheval vivant. */
export const MEMORIES_ENABLED = LIVING_HORSE_ENABLED;
