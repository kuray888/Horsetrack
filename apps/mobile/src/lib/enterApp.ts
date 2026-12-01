import { router } from "expo-router";

/**
 * Entre dans l'app après connexion ou onboarding : vide la pile (accueil de
 * l'onboarding, connexion…) avant d'ouvrir l'Accueil, pour qu'un retour (geste
 * ou bouton) ne ramène jamais à un écran de connexion alors qu'on est connecté.
 */
export function enterApp(href: "/(tabs)/today" = "/(tabs)/today") {
  try {
    if (router.canDismiss()) router.dismissAll();
  } catch {
    // Pile déjà vide : rien à retirer.
  }
  router.replace(href);
}
