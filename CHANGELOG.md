# CHANGELOG — branche release/1.4.0-conversion

*13 décembre 2026. Cette branche part de `ux/programmes` : elle contient donc
aussi ses 21 commits (programmes), jamais testés sur compte de test.*

## Ajouté dans cette session

- **Parcours d'onboarding court** (éteint). Un test A/B, `onboarding_short`,
  retire deux écrans : la robe du cheval et « Qu'est-ce que tu veux suivre ? ».
  *Pourquoi :* l'onboarding compte une dizaine d'écrans de questions, et c'est le
  seul levier de conversion côté code. *État :* livré éteint, personne ne le voit
  tant qu'on ne l'allume pas (`enabled: true` dans `lib/experiments.ts`).
- **Deux relances de plus pendant l'essai Premium** : J+1 (« ta première séance
  pas à pas ») et J+5 (« sa semaine de séances »), à 18 h, en plus de J+3.
  *Pourquoi :* la première semaine décide si l'essai sert. Elles ne partent
  jamais après la fin de l'essai, seulement si les notifications sont déjà
  autorisées, et s'arrêtent dès qu'une fonction Premium a servi. Les essais déjà
  en cours ne sont pas touchés. Textes traduits en 9 langues.

## Vérifié, rien à changer

- Paywall : annuel mis en avant, % d'économie et équivalent mensuel (calculés
  depuis le prix du store), Restaurer, Conditions d'utilisation, Politique de
  confidentialité.
- Analytics : les six étapes du tunnel sont déjà mesurées (voir AUDIT.md).
- Privacy manifest et textes d'autorisation présents.

## Volontairement non fait

- **Carottes** : écartées le 13/12 (« pas de 2e monnaie »).
- **Prix, identifiants produits, RevenueCat** : intouchés.
- **Preuve sociale** (avis, chiffres) : aucune, par règle.

## Fichiers touchés

`onboarding/steps.ts`, `useOnboardingSteps.ts`, écrans `(onboarding)/*`,
`lib/experiments.ts`, `subscription/trialLifecycle.ts`,
`subscription/trialNudgeLogic.ts`, traductions (`en.ts` + 7 langues),
`CLAUDE.md` (tableau des relances), `AUDIT.md`, `PLAN.md`.
