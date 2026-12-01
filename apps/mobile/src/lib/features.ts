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
 * Cheval vivant (cf. horses/livingHorse.ts) : allumé avec la refonte de la
 * 1.4.0 (décision du 2026-12-01, « tout dans la 1.4.0 »), initialement prévu
 * pour la 1.5.0. Repasser à `false` l'éteint partout (carte, widget, bravos,
 * souvenirs), sans rien effacer.
 */
export const LIVING_HORSE_ENABLED: boolean = true;

/** « Bravo » sur les séances et souvenirs d'un cheval partagé, et bravos
 * reçus sur la carte du cheval (cf. community/bravo.ts) : allumés avec le
 * cheval vivant. */
export const TEAM_BRAVO_ENABLED = LIVING_HORSE_ENABLED;

/** Souvenirs « Il y a un an… » sur l'Accueil (cf. agenda/memories.ts) :
 * allumés avec le cheval vivant. */
export const MEMORIES_ENABLED = LIVING_HORSE_ENABLED;
