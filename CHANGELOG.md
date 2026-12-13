# CHANGELOG — branche release/1.4.0-conversion

*13 décembre 2026. Cette branche part de `ux/programmes` : elle contient donc
aussi ses 21 commits (programmes), jamais testés sur compte de test.*

## Dernière passe (branche `amelioration/finale`, 13/12 soir)

- **Terrain et matériel** : « Où montes-tu …, et avec quoi ? » (carrière, manège, extérieur, rond de longe, pré ; taille 20 × 40 / 20 × 60 / plus grand ; barres, cavalettis, obstacles) dans « Créer son programme » et « Ton terrain et ton matériel ». Sans carrière, manège ni pré : sorties, travail à pied, récupération. Sans cavalettis : 4 exercices écartés. Manège : le gel n'empêche plus de monter. « Fait pour … » le dit.
- **Fin de semaine du programme fêtée** dans la récompense : « Semaine 1 du programme : faite. La semaine 2 est prête pour … ».
- **Soin** : le formulaire ouvert par « Soin » s'appelle « Soin », plus « Rendez-vous ».
- **Corrigé** : séance ratée puis rattrapée dans la semaine non comptée ; programme commencé un dimanche avec un planning déjà rempli qui démarrait par une semaine vide (25 séances au lieu de 30) ; « Séance du jour faite » avant le premier lundi du programme ; séance guidée resserrée (« Je n'ai que 20 min ») qui annonçait « 10 min » pour une étape de 6.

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
