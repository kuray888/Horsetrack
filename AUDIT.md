# AUDIT — conversion téléchargement → essai → payant

*13 décembre 2026. Branche `release/1.4.0-conversion`, créée sur `ux/programmes`
(cc963c2, 21 commits non fusionnés dans `main`, jamais testés sur compte de test).
Cette branche empile donc le travail de `ux/programmes`.*

## Constat principal

Le brief décrit un produit qui **existe déjà presque en entier** (voir tableau).
Refaire le quiz, le paywall ou le programme créerait des régressions et
contredirait des décisions écrites dans CLAUDE.md. Avec 434 nouveaux comptes et
4 abonnés (≈ 1 %), les chiffres disent surtout qu'**on ne sait pas où les
gens décrochent** : la 1.4.0 (onboarding en 2 pages, mesure par `stepId`) n'est
pas encore en build (build 62 non lancé au 12/12). L'écart peut venir des
versions d'avant (1.3.x), pas de ce code.

À vérifier avant d'agir : dans PostHog (hors `build_channel` development,
preview, simulator, unknown), le tunnel `onboarding_step_viewed` →
`onboarding_completed` → `paywall_viewed` → `purchase_completed`, par version.

## Brief du Programme IA : introuvable

Le « brief joint » n'était pas attaché. `docs/brief-refonte-fonctionnalites.md`
est un inventaire de fonctionnalités, pas ce brief. La comparaison ci-dessous
porte sur les six points cités dans le message.

## Tableau des écarts (un point du brief par ligne)

| Point du brief | Ce qui existe | Écart réel | Décision |
|---|---|---|---|
| Quiz ≤ 5 questions, cartes | ~10 écrans de questions (`app/(onboarding)/*`, `onboarding/steps.ts`) | Trop long pour « valeur en 30 s » | Variante courte derrière `EXPERIMENTS`, témoin = flux actuel, `stepId` inchangés |
| « Ton programme est prêt » avec aperçu perso | `result.tsx`, `plan.tsx` (« Sa première semaine », vraies données) | Aucun | Rien |
| Paywall : annuel mis en avant, équivalent mensuel, % d'économie | `PaywallView.tsx` : `annualSavingsPercent`, `pricePerMonthString`, annuel par défaut | Aucun | Rien (calculé du prix du store) |
| Essai clair, Restaurer, CGU, confidentialité | Présents (3.1.2, restore, `openLegalPage`) | Aucun | Rien |
| Apple/Google en un tap | `account.tsx` (Apple dès que Google) | À vérifier sur appareil | Liste manuelle |
| Bibliothèque d'exercices, règles de sécurité en dur | `exerciseLibrary.ts`, `constraints.ts`, `exerciseLevels.ts` | Aucun | Rien |
| Adaptation semaine par semaine, feedback en 2 touchers | `programBlock.ts` (`autoHoldDue`), « Comment c'était ? » | Non testé sur compte réel (21 commits) | Recette |
| JSON validé | Brief IA : `/api/coach/brief`, liste fermée, revérifié serveur | Aucun connu | Rien |
| **Carottes** | Écartées le 13/12 (« pas de 2e monnaie ») | — | **Non fait** : décision à confirmer |
| Notifications J1, J3, J5 | J+3 existe ; fin d'essai existe ; J+1 et J+5 absents | J+1, J+5 | À ajouter, si les chiffres le justifient (voir PLAN) |
| Rappel honnête avant la fin | `trialLifecycle.ts` (2 jours avant) | Aucun | Rien |
| Valeur dès le jour 1 | Séance offerte créée à l'onboarding, semaine 1 gratuite | Aucun | Rien |
| Privacy manifest, permissions | `PrivacyInfo.xcprivacy` + Info.plist présents | À relire avant build | Relecture |
| Version / build | 1.4.0 | Build à incrémenter au lancement EAS | Manuel |
| Android | `release/1.3.2-android` | Clé `goog_` manquante | Manuel |

## Correspondance des événements demandés

Aucun événement existant n'est renommé. Seuls les manques sont ajoutés (à
l'union `AnalyticsEvent` d'abord).

| Demandé | Existant |
|---|---|
| onboarding_start | `onboarding_step_viewed` (stepId « welcome ») |
| quiz_complete | `onboarding_step_viewed` (stepId « result ») |
| paywall_view | `paywall_viewed` |
| trial_start | `purchase_completed` avec `status: "trialing"` (vérifié dans `store.tsx`) |
| program_created | `program_block_started` |
| session_1_done | `program_session_done` (1re séance, jours depuis le départ) |

## Frictions et risques repérés

1. **Longueur de l'onboarding** (~10 écrans de questions) : seul vrai levier de
   conversion côté code, mesurable via `onboarding_step_viewed`.
2. **Deux A/B éteints** (`paywall_plans`, `paywall_social_proof`) : à n'allumer
   qu'un à la fois ; à ce volume (~380 comptes/mois) aucun test ne conclut en
   moins de plusieurs mois. Préférer avant/après.
3. **Pas de preuve sociale** : règle actuelle, rien d'inventé.
4. **21 commits `ux/programmes`** jamais joués sur compte de test.
5. **Acquisition** : `docs/plan-retention-revenus-2027.md` conclut que le goulot
   est le volume d'arrivées, pas la mécanique.

## Ce qui ne peut pas être vérifié ici

Build EAS iOS et Android, achat et restauration en sandbox, URLs dans App Store
Connect, rendu sur iPhone SE et thème sombre.

## Lot 3 (vérifié le 13/12)

Les six événements demandés sont couverts par l'existant ; aucun événement ajouté.
Dans PostHog : `trial_start` = `purchase_completed` filtré sur `status = trialing` ;
`session_1_done` = `program_session_done` (1re séance du programme, jours depuis
le départ, via `programMetrics.ts`).
