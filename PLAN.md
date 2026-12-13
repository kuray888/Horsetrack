# PLAN — seulement les écarts réels, par impact sur le revenu

Chaque lot : test d'abord, puis `pnpm --filter @cheval/mobile test`,
`npx tsc --noEmit`, `npx eslint <fichiers>` ; textes via `t()`, `en.ts` et les
7 langues (traduites ici, jamais par l'API) ; un commit par lot, en français.

1. **Onboarding court (variante)** — `EXPERIMENTS.onboarding_short`
   (témoin = flux actuel, éteint tant que non validé). Garde les `stepId`
   existants : discipline, cheval, rythme/jours, objectif, compte. Mesure
   depuis « result ».
2. **Relances d'essai J+1 et J+5** — logique pure testée dans
   `trialLifecycle.ts`, seulement si les notifications sont déjà autorisées,
   annulées dès qu'une fonction Premium sert ; ligne ajoutée au tableau
   « Relances » de CLAUDE.md dans le même commit.
3. **Événements manquants** — vérifier `trial_start` (propriété d'essai sur
   `purchase_completed`) ; ajouter à l'union seulement ce qui manque.
4. **Recette des 21 commits `ux/programmes`** sur compte de test, puis
   correctifs.
5. **Livrables** : CHANGELOG.md, TEST_CHECKLIST.md, RELEASE_NOTES.md (FR/EN,
   4 lignes), liste du manuel.

## Décisions pour toi (rien n'est fait sans accord)

- Carottes : refusées le 13/12 ; confirmer.
- Allumer `paywall_plans` (annuel seul au premier coup d'œil) : un seul test
  à la fois.
- Aucun prix, identifiant produit ni réglage RevenueCat touché ; aucun push,
  aucune soumission.
