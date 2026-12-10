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
 * pas assez abouti pour sortir, la refonte part sans lui). Éteint aussi
 * l'écran « Le coin de … ». Le cheval reste la mascotte, dans « La semaine
 * de … » (today/components/WeekHorsePortrait.tsx). En développement, `EXPO_PUBLIC_DEV_LIVING_HORSE=1` l'affiche.
 */
export const LIVING_HORSE_ENABLED: boolean =
  false || (typeof __DEV__ !== "undefined" && __DEV__ && process.env.EXPO_PUBLIC_DEV_LIVING_HORSE === "1");

/** « Bravo » sur les séances et souvenirs d'un cheval partagé, et dernier
 * bravo reçu sur « La semaine de … » (cf. community/bravo.ts) : allumés seuls
 * en 1.4.0 (décision du 2026-12-04), indépendamment du cheval vivant. Table
 * horse_reactions du fil, déjà en production. */
export const TEAM_BRAVO_ENABLED = true;

/** Écran « la robe » de l'onboarding (app/(onboarding)/horse-coat.tsx) :
 * allumé le 2026-12-04 pour le cheval dessiné, ÉTEINT le 2026-12-08 : plus
 * de dessin, il ne colorait plus que le médaillon (la robe se règle depuis
 * la fiche). Un écran de moins avant la valeur. */
export const COAT_STEP_ENABLED = false;

/** Souvenirs « Il y a un an… » sur l'Accueil (cf. agenda/memories.ts) :
 * allumés seuls en 1.4.0, indépendamment du cheval vivant. */
export const MEMORIES_ENABLED = true;

/** « Scanner un document » dans « + » de l'Accueil (1.4.0, cf.
 * scan/useScanFlow.tsx). Le serveur a son propre interrupteur
 * (SCAN_ENABLED), éteint tant que la confidentialité n'est pas à jour :
 * passer ceci à false retire le bouton du build si la partie juridique n'est
 * pas prête à la soumission. Éteint pour la 1.4.0 (décision du 2026-12-10 :
 * étiquette « Photos » d'App Store Connect et accord de confidentialité pas
 * encore faits) ; à rallumer en 1.4.1 avec SCAN_ENABLED=1 sur Vercel. */
export const SCAN_ENABLED = false;

/** Coach de la semaine (1.4.0, décision du 2026-12-08) : la semaine de
 * séances préparée pour le cheval (coach/weekPlan.ts), dans « Planifier ma
 * semaine », la séance guidée et l'onboarding. Éteint : l'app revient à
 * « Reprendre la semaine passée ». */
export const WEEK_COACH_ENABLED = true;

/** Séance guidée à l'écoute (1.4.0) : les étapes lues à voix haute
 * (lib/voice.ts, expo-speech, module natif : nouveau build requis). Éteint :
 * la séance guidée reste à l'écran. */
export const VOICE_GUIDE_ENABLED = true;
