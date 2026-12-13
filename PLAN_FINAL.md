# PLAN_FINAL — dernière passe avant le marketing (13/12/2026)

Branche : `amelioration/finale` (partie de `release/1.4.0-conversion`). Rien n'est poussé.

## Ce que j'ai pu voir, et ce que je n'ai pas pu voir

- **Inscription par e-mail (le « bloquant »)** : ce n'est pas un bloquant de production.
  Sur 21 jours, les 158 inscriptions par e-mail ont toutes reçu leur e-mail de confirmation
  (`confirmation_sent_at`), et 13 sont arrivées aujourd'hui. Les 2 seuls comptes sans envoi
  sont les comptes de recette en `@example.com`, créés à la main. `example.com` est un domaine
  réservé qui ne reçoit pas de courrier : le serveur d'envoi le refuse et Supabase renvoie 500.
  **Rien à corriger.** Pour un futur compte de test : le créer dans Supabase > Authentication >
  Add user, avec « Auto Confirm », ou utiliser une vraie adresse `+recette` de ta boîte.
- **Audit à l'écran : fait le 13/12 au soir**, avec ton accord, sur le compte connecté. État
  sauvegardé avant (base et données de l'app), remis à l'identique après : le seul ajout en
  base (un programme de recette) a été supprimé, l'Accueil est revenu au même écran.
- **PostHog : pas lisible d'ici** (aucune clé personnelle). L'usage vient de la base, en
  lecture seule, sur 30 jours.

## Chiffres de départ (base, lecture seule)

| Mesure | Valeur | Remarque |
|---|---|---|
| Comptes créés en 28 jours (`auth.users`) | 249 | Tu en comptes 434 : voir B3 |
| … dont au moins une séance notée | 131 (53 %) | |
| … dont au moins une séance **faite** | 67 (27 %) | l'activation réelle |
| Inscrits par e-mail qui n'ont jamais confirmé (21 j) | 29 sur 158 (18 %) | voir B2 |
| Usage sur 30 j : rendez-vous / soins | 272 | à garder |
| Dépenses | 115 | à garder |
| Journal | 64 | à garder |
| Séances GPS | 48 | à garder |
| « À faire » | 78 (33 cavaliers) | à garder |
| Objectifs | 18 | à garder |
| Concours | 20 | à garder |
| Programmes (`program_blocks`) | 1 | la 1.4.0 n'est pas sortie : aucune conclusion possible |

Rien ne justifie de retirer une fonction : toutes les fonctions secondaires mesurables servent.

## A. Sûr, je le fais (fiabilité, aucune apparence changée)

| # | Amélioration | Impact | Risque | Effort | Où | État |
|---|---|---|---|---|---|---|
| A1 | Une séance ratée puis rattrapée plus tard dans la semaine compte comme faite. Avant : « 2 sur 3 », semaine jamais complète, ajustement automatique déclenché à tort | Fiabilité, rétention | Faible | S | `coach/programBlock.ts` (`blockSessionMarks`) | **Fait**, `8d66638`, test vitest |
| A2 | TEST_CHECKLIST : comment créer un compte de recette (Auto Confirm, jamais `example.com`) | Recette possible | Nul | XS | TEST_CHECKLIST.md | Fait avec ce plan |
| A3 | Programme commencé un dimanche, semaine suivante déjà remplie : la semaine 1 était vide (« 6 semaines », 25 séances) | Fiabilité | Faible | S | `coach/program.ts` | **Fait**, `3200afc`, vu à l'écran |
| A4 | « Séance du jour faite » affiché avant le premier lundi du programme | Fiabilité | Faible | XS | `ProgramHeroCard` | **Fait**, `14b3e7b`, vu à l'écran |
| A5 | Séance guidée resserrée : « 10 min pas… » annoncé « environ 6 min » | Fiabilité | Faible | S | `coach/guided.ts` | **Fait**, `77fbc63`, vu à l'écran |
| A6 | **Terrain et matériel** (ta demande) : lieux, taille, cavalettis, règles, « Fait pour … » | Personnalisation, rétention | Moyen | M | `availability.ts`, `constraints.ts`, `program-setup.tsx`, `WeekPlanCard` | **Fait**, `99bb64a`, vu à l'écran |
| A7 | Programme personnalisé au jour : tests ajoutés (fatigué, boiterie, jour et veille de concours, matériel retiré) | Fiabilité | Nul | S | `programNow.test.ts` | **Fait**, tout passe |
| A8 | B1 réalisé en partie : fin de semaine du programme fêtée dans la récompense | Conversion | Faible | S | `today/saveReward.ts` | **Fait**, `46c5d02`, testé, pas vu à l'écran (il faut finir une vraie semaine) |
| A9 | Formulaire du soin titré « Rendez-vous » | Clarté | Nul | XS | `AppointmentForm`, Accueil, fiche | **Fait**, `80b6772`, vu à l'écran |

Autres cas des programmes déjà couverts par des tests existants, relus : blessé = pause sans
bouton, boiterie du jour, deux séances le même jour, séance d'une autre semaine, départ un
dimanche, plafond de +10 %, semaine à moins de 50 %, déplacement refusé dans une semaine
déjà notée.

## B. Change l'apparence ou un parcours : à valider

Classés par impact sur le revenu à volume égal.

| # | Amélioration | Chiffre visé · événement | Risque | Effort | Où |
|---|---|---|---|---|---|
| B1 | **Fin de semaine du programme fêtée** : « Semaine 1 de Floy : faite ». Gin, vibration, la semaine suivante annoncée, sans confettis. Pour le gratuit, la semaine 2 se montre avec « Voir la semaine 2 », qui n'ouvre le paywall qu'au toucher. C'est le moment où la valeur Premium se ressent | Conversion · `program_week_completed` (week=1) → `paywall_viewed` (source `coach_program_block`) → `purchase_completed` | Faible | M | `useSessionDonePrompt`, `ProgramHeroCard` |
| B2 | **18 % des inscrits par e-mail ne confirment jamais**. Deux options : code à 6 chiffres saisi dans l'app au lieu du lien, ou confirmation demandée plus tard (`mailer_autoconfirm`). C'est un réglage Supabase et un choix de sécurité : décision à toi | Activation · comptes confirmés / inscrits (base), `onboarding_completed` | Moyen | M | Supabase Auth, `app/(onboarding)/account.tsx` |
| B3 | **434 contre 249** : si PostHog compte 434 personnes et la base 249 comptes, environ 40 % décrochent avant d'avoir un compte. À mesurer d'abord : `onboarding_step_viewed` (stepId de l'écran compte) → compte créé. On ne change rien tant que le chiffre n'est pas vu | Activation · tunnel PostHog par `stepId` | Nul (mesure) | XS | PostHog |
| B4 | **Reprise après blessure ou repos** : aujourd'hui, pendant la pause, le calendrier du programme continue. Au retour, le cheval reprend directement dans une semaine plus soutenue. Proposition : au retour, « Reprendre où il en était » (les semaines se décalent) ou « Programme de reprise ». C'est un point de sécurité autant que d'expérience | Fiabilité, rétention J30 · `program_block_stopped` après une pause, nouvel événement `program_resumed` | Moyen (données du bloc) | M | `programBlock.ts` (`blockState`), `ProgramBlockView` |
| B5 | **Rattrapage visible** : la pastille d'une séance rattrapée dit « Rattrapée jeudi » au lieu d'un simple coche. Petite victoire, sans reproche | Rétention J7 · `program_session_done` | Faible | S | `ProgramHeroCard` (pastilles) |
| B6 | **Rappel du matin = la séance du programme** (« Aujourd'hui : plat, 35 min avec Floy »), seulement si les notifications sont déjà autorisées. Le texte entre dans le tableau des relances | Rétention J7/J30 · `app_opened` depuis la notification, `program_session_started` | Faible | S | `lib/notifications.ts`, docs/regles-fonctionnalites.md |
| B7 | **Fin de programme** : un bilan partageable façon Strava (semaines actives, minutes, séance préférée), puis le programme suivant en un toucher | Rétention J30, viralité · `program_block_summary_opened`, partage | Faible | M | écran du bilan |
| B8 | **Accueil du soir** : la carte « Ton coach » montre la séance de samedi un dimanche à 22 h, avec deux actions (« Planifier cette séance » et « Activer le coach IA »). Proposition : une seule action, et « Activer le coach IA » dans « Pourquoi cette séance » | Activation · `coach_program_entry` | Faible | S | `HomeHeroCard` |
| B9 | **Planning déjà plein** : un cavalier qui a déjà 3 séances prévues ou plus chaque semaine (créneaux réguliers) obtient des semaines de programme « Pas de séance à préparer ». À choisir : le programme reprend ses séances prévues (et les compte), ou les remplace | Fiabilité, rétention · `coach_program_viewed` (`sessions`) | Moyen | M | `coach/program.ts` (`planWeeks`) |
| B10 | **Séance guidée sur iPhone SE** : la carte « Ensuite : … » est coupée au-dessus de l'anneau du minuteur (on peut la faire défiler, mais elle paraît tronquée) | Ressenti · — | Faible | S | `app/guided-session.tsx` |
| B11 | **Taille de la carrière** : gardée et donnée au coach IA, mais aucune séance calculée n'en dépend encore (figures dessinées en 20 × 40). Prochaine étape : figures à l'échelle | Personnalisation | Faible | M | `arenaFigures.ts` |

## C. Gros chantier : version suivante

| # | Chantier | Pourquoi plus tard |
|---|---|---|
| C1 | Programme en chemin (façon Duolingo) : une case par séance, la séance du jour en relief, et le rattrapage | Refonte de l'écran du programme |
| C2 | Paywall après la 1re séance faite, en A/B contre le paywall d'onboarding | Il faut d'abord 2 à 3 semaines de données 1.4.0 propres |
| C3 | Onboarding réordonné selon B3 | Il faut d'abord la mesure B3 |
| C4 | Passe accessibilité complète (VoiceOver, texte agrandi, iPhone SE) sur tout le parcours programme | Elle se fait à l'écran, sur un compte de test |

## Ce qui m'attend de toi

1. **Un compte de recette** (Auto Confirm, voir A2) et son mot de passe, dans le chat seulement. Ou ton accord pour que je le crée. C'est ce qui débloque l'audit à l'écran et les captures avant/après.
2. **Valider ou refuser** chaque ligne de B. Je ne touche à aucune apparence avant.
3. B2 (confirmation par e-mail) et B4 (reprise après blessure) : un choix de ta part.
