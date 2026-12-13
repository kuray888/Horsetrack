# Ce qui reste à faire à la main

1. **Chiffres PostHog** (hors `build_channel` development, preview, simulator, unknown) : tunnel `onboarding_step_viewed` → `onboarding_completed` → `paywall_viewed` → `purchase_completed`, par version. Dit où les gens décrochent et si le parcours court vaut d'être allumé.
2. **Décider** d'allumer ou non `onboarding_short` (un seul test à la fois ; `paywall_plans` reste éteint).
3. **Recette** de TEST_CHECKLIST.md sur iPhone, surtout les programmes (21 commits jamais testés).
4. **Fusion** : cette branche empile `ux/programmes` ; rien n'est poussé ni fusionné. À fusionner dans `release/1.4.0` quand tu l'auras testée.
5. **Version et build** : `app.json` reste 1.4.0 ; le numéro de build s'incrémente au lancement EAS (le 62 n'est pas lancé).
6. **Builds EAS** iOS et Android. Android : clé RevenueCat `goog_` encore manquante.
7. **Sandbox** : achat et restauration (TEST_CHECKLIST §1).
8. **App Store Connect** : mêmes URLs Conditions d'utilisation et Politique de confidentialité que dans l'app ; coller RELEASE_NOTES.md ; relire la fiche 9 langues (`docs/fiche-app-store-1-4-0-9-langues.md`).
9. **Relecture par un natif** : paywall, accord IA, Urgence ; et les 4 nouveaux textes de relance d'essai.
10. **Privacy manifest** : relire `ios/Horsetrack/PrivacyInfo.xcprivacy` avant le build (présent, non modifié).
11. **Décisions ouvertes** : carottes (refusées le 13/12), relances J+1 et J+5 à garder ou non selon la rétention.
12. **Branche `amelioration/finale`** (9 commits, partie de `release/1.4.0-conversion`) : à relire et fusionner quand tu l'as testée (TEST_CHECKLIST §7). Rien n'est poussé.
13. **Relecture par un enseignant** : la règle « ni carrière, ni manège, ni pré → sorties, travail à pied, récupération » et le rond de longe = longe seulement.
14. **Décisions ouvertes du PLAN_FINAL** : reprise après blessure (B4), confirmation de l'e-mail (B2), programme d'un cavalier qui a déjà toutes ses séances prévues (B9).
