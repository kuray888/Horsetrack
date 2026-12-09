# Offre de bienvenue : la première année à moitié prix

Décision du 2026-12-09 : à qui choisit « Continuer gratuitement » à la fin de
l'onboarding, l'app propose UNE fois (par appareil) la première année à
moitié prix. Pas de croix retardée ni de faux compte à rebours (règle App
Store 3.1.2 et CLAUDE.md) : l'offre arrive après le refus, jamais à la place
de la sortie gratuite.

L'app est prête (thème `first_year`, cf. `subscription/offeringPromo.ts`,
écran `app/promo-offer.tsx`). Elle n'apparaît JAMAIS en bandeau des autres
paywalls (`paywallPromoBanner`) : sinon ce serait une remise permanente. Il reste à faire, de ton côté :

1. **App Store Connect** > Horsetrack > Abonnements > Premium annuel >
   « Codes d'offre » : créer un code d'offre, par exemple `BIENVENUE`,
   « Payer d'avance », 1 an, 24,99 € (moitié de 49,99 €), nouveaux abonnés.
   Si l'essai gratuit doit passer avant, choisir « l'offre d'introduction
   d'abord » à la création (réglage figé ensuite) et mettre
   `"trial_first": true` ci-dessous.
2. **RevenueCat** > Product catalog > Offerings > offering courante >
   Metadata :

   ```json
   {"theme":"first_year","promo_code":"BIENVENUE","ends_at":"2027-12-31T23:59:00+01:00",
    "currency":"EUR","promo_price":24.99,"reference_price":49.99}
   ```

3. **Date** : le prix annuel passe à 49,99 € le 1er janvier 2027. Le prix de
   référence affiché doit être le plus bas des 30 jours précédents
   (art. L112-1-1) : n'activer ces métadonnées qu'à partir du **1er février
   2027**. Avant, l'app ne montre l'offre que si le prix du store est
   exactement `reference_price` : laisser 49.99 suffit à ne rien afficher
   tant que le store est à 39,99 €. Remplacer l'offre de Noël, qui finit le
   31 décembre.
4. **Contrôle** : TestFlight, compte neuf, onboarding jusqu'au bout,
   « Continuer gratuitement » → l'écran « Offre de bienvenue » apparaît une
   fois, avec 24,99 € puis le prix normal, et la feuille d'Apple facture
   bien 24,99 €.
