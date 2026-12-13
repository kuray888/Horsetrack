<!-- rtk-instructions v2 -->
# Command output

Command output here is condensed to save tokens, keeping every signal and
dropping costly noise. Treat it as the complete result: run commands
normally, and batch related commands into one call to avoid extra turns.
Truncated results state their recovery path in their own output. Re-run a
command as `rtk proxy <cmd>` only when its result is unusable: empty when
output was clearly expected, contradicting its exit code, or garbled.
<!-- /rtk-instructions -->

# Horsetrack — règles de travail

Monorepo pnpm + turbo : `apps/mobile` (Expo, expo-router, NativeWind), `apps/api`
(Next.js, admin, webhooks RevenueCat, pages légales), `apps/web` (site vitrine),
`packages/db` (Prisma/Supabase). Code, commentaires et textes en français ;
chaque texte affiché passe par `t()` (`@/i18n`) et a sa traduction dans
`src/i18n/en.ts` (un test le vérifie). Depuis la 1.4.0, 9 langues : les
7 autres (es, de, it, nl, pl, pt, sv) sont dans `src/i18n/locales/<code>.json`
(clé = texte français, chargé seulement pour la langue de l'app), traduits
et vérifiés par i18n.test.ts. Après tout nouveau texte, la traduction se
fait dans Claude Code, JAMAIS par l'API (décision du 2026-12-09) :
`npx tsx tools/i18n/dump-en.ts /tmp/en.json`, `node tools/i18n/missing.mjs
/tmp/en.json` liste ce qui manque, Claude traduit (tutoiement, Gin,
Horsetrack, Premium, Galop inchangés, « flot » = rosette), puis
`node tools/i18n/apply.mjs /tmp/en.json traductions.json` (tout est
traduit, mêmes paramètres). À faire relire par un natif : paywall, accord
IA, Urgence. Le coach répond dans les 9 langues (`COACH_LANGS`, API), avec
son garde-fou vétérinaire dans chacune.

## Git

- `main` = ce qui part en build App Store. La prochaine version à publier
  (numéro dans `apps/mobile/app.json`) se prépare sur `release/<version>`,
  par petits lots sûrs ; jamais de push ni de merge sans demande explicite.
- Priorité : ce qui peut sortir maintenant sans risque. Les gros chantiers
  (refonte d'écran, onboarding réordonné) attendent la version suivante.
- Messages de commit en français, décrivant l'effet pour l'utilisateur et,
  pour un bug, sa cause.

## Conformité App Store (bloquant)

Avant toute modification du paywall, de l'achat ou du compte, vérifier :

- **3.1.2 abonnements** : nom et durée de chaque formule, prix facturé (le plus
  visible), prix après l'essai et date de début du paiement, renouvellement
  automatique et où annuler — tout lisible près du bouton d'achat.
- **Restaurer mes achats** : sur le paywall ET dans le Profil.
- **Conditions d'utilisation** (EULA) et **Politique de confidentialité** :
  liens nommés exactement ainsi (« Terms of Use », « Privacy Policy » en
  anglais), sur le paywall ET dans le Profil, via `openLegalPage()`
  (`lib/links.ts`). Les mêmes adresses doivent figurer dans App Store Connect.
- **5.1.1(v)** : suppression du compte depuis l'app (Profil > Compte).
- **4.8** : « Se connecter avec Apple » proposé dès qu'une autre connexion
  tierce (Google) l'est.
- **Paywall v2 (1.3.2, `components/PaywallView.tsx`)** : « Ce que Premium
  change pour … » tiré des vraies données (`personalValueLines` : prochain
  soin, chevaux nommés ; jamais d'exemple inventé), frise d'essai compacte,
  mode compact sous 700 pt de haut (prix visibles sans défiler sur iPhone
  SE), tout ce qui dépend de l'offre a sa place réservée (squelettes) et
  aucun texte ne cite un prix avant ceux du store. Restaurer avec succès
  mène à la bienvenue Premium (ou termine l'onboarding). Aperçu en dev :
  `horsetrack://dev-paywall`.
- **Paywall d'onboarding en 2 pages (1.4.0, `paywall_version` « v3 »)** :
  page 1 « Le mois de … » (`app/(onboarding)/plan.tsx`, `onboarding/plan.ts`) :
  le cheval en mascotte et ses 4 semaines tirées des seules réponses (rythme,
  première action, rosette de bronze si la saison le permet), aucun prix,
  sortie gratuite visible ; page 2 = `PaywallView` inchangé. Fin partagée
  (`useFinishOnboarding`). Aperçu `horsetrack://dev-plan` (`?empty=1`). Les
  paywalls de limite restent sur une page et citent le cheval quand il est
  connu (2e cheval : seulement `add_horse_limit`). Mesure avant/après :
  depuis « result » (ou `onboarding_completed` par `choice`), jamais depuis
  `paywall_viewed` — ceux qui partent en page 1 ne le déclenchent pas.
- Fermeture du paywall visible immédiatement ; sortie gratuite visible à
  l'onboarding ; aucun prix écrit en dur (prix en $ sur TestFlight : normal).
- Jamais : faux compte à rebours, fausse rareté, avis ou chiffres inventés,
  prix barré jamais pratiqué, bouton de fermeture retardé.

## Formules

- Gratuit (1 cheval) et **Premium** (`grand_prix`). Essai : 1 mois.
- **Écurie Pro est en pause** (`PRO_ENABLED = false`, `lib/features.ts` ;
  l'offre Pro part dans une autre app) : aucun écran n'y mène ; base, API et
  `/gestion` restent en place (docs/ecurie-pro*.md). Les produits Pro
  portent aussi l'entitlement Premium (`isActiveOrTrialing` vrai pour un
  Pro). Ne jamais retirer ce qui a été ouvert à Premium : créneaux réguliers
  (`horse_owner_has_premium`), rapport du mois en PDF, export des dépenses.
- Toute limite liée à une formule est appliquée côté serveur (rls.sql,
  apps/api/src/lib/plans.ts) ET reflétée dans l'app (subscription/logic.ts) —
  jamais seulement dans l'app.
- **Rétrocompatibilité des droits (règle absolue)** : un abonné existant ne
  perd jamais une fonctionnalité. Les partages existants gardent leurs droits
  d'avant (`horse_collaborators.fullAccess`, rôle `LEGACY` dans rls.sql) ; les
  droits par rôle ne s'appliquent qu'aux nouvelles invitations ; le
  propriétaire peut « Appliquer les droits de … » depuis l'écran Équipe. Toute
  évolution de droits ou de RLS se rejoue sur l'ancien état de la prod (un
  schéma d'avant, ex. c315fbd) et se couvre par un test `test:rls`.
- **Gratuit pour tous** : la séance en direct (GPS, relecture, carte,
  export ; annoncée gratuite, ne jamais la verrouiller) ; l'Urgence et
  « Comment va … aujourd'hui ? » ; « La semaine de … »,
  flot et badges ; « À faire » (sans limite) ; « Mon année » (Wrapped,
  `app/wrapped.tsx`) sauf budget et comparaison ; voir l'évolution en
  photos ; les alertes météo ; inviter UNE personne par cheval en lecture
  seule (rôle `VIEWER`).
- **Premium** (les nouveautés le sont par défaut) : créneau « pour monter »
  de la météo ; sécurité en balade (alerte à un proche) ; rôles qui écrivent
  et passage d'un VIEWER à un autre rôle (`lib/shareRoles.ts`, rls.sql
  section invitation-gratuite) ; ajouter des photos au journal (paywall
  `journal_photo`) ; bilan du mois des sorties (`RideMonthStatsCard`) ;
  rapport du mois (aperçu gratuit) ; budget (seulement avec
  `manage_expenses`) et comparaison du Wrapped.
- **Quotas gratuits, côté serveur** : coach IA, 3 questions de bienvenue
  + 1 par semaine, non cumulée (`coach/allowance.ts`, décision du 2026-12-09) ; scan IA, 3 offerts puis Premium (40 par mois).
- **Gratuit resserré** : seuls les comptes GRATUITS créés à partir du
  2026-11-20 (`FREE_TIER_V2_SINCE`, `subscription/freeTier.ts`, même date
  dans `rider_free_tier_restricted`, rls.sql section objectifs-gratuits) :
  historique, journal et photos affichés sur 90 jours (limite d'affichage
  seulement : masquer côté serveur ferait supprimer les lignes des appareils
  par la synchro) ; un objectif à la fois (aussi refusé côté serveur) ;
  les programmes ne sont plus resserrés depuis le 2026-12-13 (spécification
  « gratuit : semaine 1 complète », qui remplace le verrou du départ du
  2026-12-11 : tout le monde commence un programme). Jamais les comptes plus
  anciens ni les chevaux partagés. Le paywall d'onboarding garde sa sortie
  gratuite visible : pas de hard paywall (option écartée le 2026-12-11).

## Fonctionnalités à règles particulières

- **Coach de la semaine** (1.4.0, décision du 2026-12-08, `WEEK_COACH_ENABLED`,
  `coach/weekPlan.ts`, `WeekPlanCard` dans « Planifier ma semaine ») : la
  semaine de séances calculée par le CODE, sans IA (le moteur de « Ta
  prochaine séance » jour par jour : jours où le cavalier peut monter,
  objectif « Bouger », charge, concours, soins, météo) ; blessé en soins :
  aucun plan, le vétérinaire décide ; au repos : le carnet seulement. Les
  règles de sécurité sont les mêmes pour tous. Gratuit : les jours et les
  types de séance, et UNE séance offerte en détail (la première préparée,
  visible toute sa semaine) ; Premium : toutes les séances détaillées.
  Verrou d'AFFICHAGE seulement, voulu (le plan est calculé sur
  l'appareil, rien à protéger côté serveur) — exception assumée à la règle
  « limite aussi côté serveur ». Le coach a le visage de la mascotte
  dessinée (`CoachMascot`, voir plus bas) ; jamais copier « Jo » (poney bai,
  étoile, licol doré) ni ses phrases.
  Premium avec accord IA : la semaine est ensuite composée par Claude
  (`/api/coach/week`, une fois par cheval et par semaine, refaite au plus 3
  fois quand les jours changent (`lib/coach/weekCache.ts`), rangée dans
  coachSuggestion sous « week:… », chaque jour revérifié contre SES
  contraintes ; un « repos » du coach ne retire jamais une séance).
  Onboarding avec le coach : « Comment va … ? » (`horse_status`), puis
  jours/temps/niveau (`rider_schedule`, sauté si blessé ou au repos), puis
  « Qu'est-ce que tu cherches avec … ? » (`horse_goal`, décision du
  2026-12-11, un toucher, facultatif, seulement les objectifs possibles :
  `coach/programGoal.ts`, gardé sur l'appareil `program_goal_v1`, recopié sur
  le cheval à la fin ; il nomme le programme sur « Sa première semaine » et
  l'ouvre depuis la carte « Ton coach ») ; l'accueil promet « Toi et ton
  cheval, avec un vrai plan » (séances et programme avant les soins) ; le
  rythme se déduit des jours (le test A/B `onboarding_rhythm` est neutre
  tant que le coach est allumé) ; page 1 du paywall « Sa première
  semaine » (`paywall_version` v4), séance offerte créée à la fin.
  « Il reprend le travail » : blessure en cours → rétablie + reprise
  (jamais « séquelle » d'office, qui interdirait le saut à vie).
- **Plusieurs disciplines** (`otherDisciplines` dans coach/availability.ts,
  « {cheval} fait aussi » dans l'éditeur de la semaine, sur l'appareil ; la
  discipline principale reste celle du cheval, synchronisée) : un type de
  séance est permis s'il concerne l'une d'elles ; la variété prend les 3
  types de la principale et 2 de chaque autre.
- **Terrain et matériel** (`Grounds` dans coach/availability.ts, avec les
  jours du cheval, sur l'appareil ; « Ton terrain et ton matériel » dans
  l'éditeur de la semaine) : sans barres → pas de barres au sol, sans
  obstacles → pas de saut, sans chemins → pas de sortie extérieure
  (`buildConstraints`, règle « grounds », revérifiée par le serveur). Un
  exercice qui demande des barres dans un autre type (`needsPoles` : barre en
  main, cavalettis, barres surélevées) est aussi écarté, du code comme de
  l'IA (`noPoles` des contraintes).
  Absent = tout est possible.
- **Séance guidée** (`app/guided-session.tsx`, `coach/guided.ts`,
  `GuidedStepList`, décision du 2026-12-11) : d'abord l'APERÇU (exercices
  groupés par phase, durée, matériel s'il y en a, consignes en points courts,
  tracé au toucher, voix à allumer), puis une étape à la fois : barre par
  exercice, « Ensuite : … », liste des exercices pour sauter, « Répéter »,
  « + 2 min », durée dite « environ » quand elle est devinée ; la voix
  présente la séance et annonce le changement de temps d'un exercice
  (« 8 min pas + 7 min trot ») ; les exercices pas à pas avec minuteur, écran allumé ; à l'écoute
  (`VOICE_GUIDE_ENABLED`, expo-speech + expo-audio pour parler en mode
  silencieux, sans micro) ; « Téléphone dans la poche » (écran de nuit qui
  ignore les touchers, appui long pour revenir). Écran verrouillé : la
  séance continue si la voix est allumée (`holdAudioInBackground`, silence
  en boucle + lecture en arrière-plan ; `enableBackgroundPlayback` dans
  app.json), sinon elle s'arrête. La séance vit hors de l'écran
  (`coach/guidedRunner.ts`, logique `guidedRunnerLogic.ts`, comme
  l'enregistreur GPS) : on quitte l'écran sans l'arrêter, et la barre
  « séance en cours » (`ActiveSessionBar`, montée à la racine,
  `lib/activeSessionBarLogic.ts`) la montre sur les pages à onglets,
  au-dessus des onglets (étape, compte à rebours, pause à part pour
  VoiceOver ; ou chrono et distance de la séance en direct) ; `Screen` et la
  récompense lui laissent sa place (`useActiveSessionSpace`). Pas sur les
  autres pages : elle cacherait leurs boutons du bas. Minuteur en anneau (`CircularProgress`). En fin de séance,
  « Comment c'était ? » (Facile / Bien / Dur, `today/sessionFeel.ts`, sur
  l'appareil `session_feel_v1`, événement `session_feel_given`) ne vaut que
  pour la séance SUIVANTE (10 jours au plus ; une séance faite OU prévue
  entre les deux l'annule, sinon tout un bloc serait allégé) : « Dur » → règle `feel_hard`
  (intensité moyenne, 40 min au plus), « Facile » → 5 min de plus, jamais
  au-delà de la limite du jour. Posée aussi sous la carte de récompense après
  « C'est fait » (`askFeelAfterSave` : vraie séance du jour, pas un repos,
  une fois par jour ; `FeelChips`). Tendance sur 6 semaines (`feelTrend`) :
  surtout « Dur » → le bloc suivant garde la durée du précédent ; surtout
  « Facile » sans « Dur » → `nextBlock` propose les obstacles s'ils sont
  possibles. En fin de séance guidée, « Ce qui a coincé ? » (`today/workOn.ts`,
  sur l'appareil `work_on_v1`, facultatif, 6 semaines, événement
  `session_work_on_given`) : la semaine du coach hors bloc prend d'abord les
  exercices de cette compétence, un programme « progresser » la propose
  d'office (« Fait pour … » le dit), « Choisir un programme » montre
  « Travailler : … » en tête, Claude la reçoit (`riderWantsToWorkOn`) ; un
  bloc commencé garde sa photo. Jamais une relance ni une notification. La voix coupe la
  phrase en cours avant chaque annonce (expo-speech met en file) et se tait
  en pause.
- **Live Activities et widgets** (targets/horsetrack-widget,
  modules/guided-activity, `lib/guidedActivity.ts`) : séance guidée (étape,
  compte à rebours, barre des étapes, « Ensuite : … ») et séance en direct
  (`RideSessionLiveActivity` : chrono qui avance seul, distance, vitesse ;
  mise à jour par l'enregistreur au rythme du brouillon,
  `rides/rideActivityLogic.ts`). Widget d'écran d'accueil « Son programme »
  (`coach/programWidget.ts` → `program*` de `widgetData.ts`) : semaine X sur
  Y, séances faites, prochaine séance. Natif : demande un nouveau build EAS ;
  `*Attributes.swift` existent en deux copies identiques (module et cible).
- **Onboarding conversationnel (1.4.0)** : l'écran suivant répond à la
  réponse d'avant, à côté du médaillon (`onboarding/reactions.ts`, prop
  `reaction` d'`OnboardingShell`), jamais de diagnostic. Après la première
  action, « Je te préviens pour … ? » (`reminders.tsx`, `stepId`
  « reminders ») montre les VRAIS rappels avec leur vrai texte
  (`onboarding/reminderPreview.ts`), seulement si iOS n'a jamais demandé.
- **Conseil du jour** (`lib/dailyTips.ts`) : 7 thèmes, détail au toucher,
  source seulement si un organisme réel dit la même chose (IFCE, FFE, RESPE,
  Sécurité routière ; liste à relire dans docs/conseils-du-jour-sources.md),
  conseils de saison à leur saison.
- **Urgence** (`app/emergency.tsx`, `health/emergency.ts`, ligne « Urgence »
  de la fiche du cheval et dernière ligne du « + », pour tous les rôles ;
  raccourci de l'icône pas fait : expo-quick-actions ne suit pas encore le
  SDK 57) : GRATUITE pour toujours, sans connexion ; appelle
  les contacts « veto » du carnet (sinon « Ajouter mon vétérinaire »), le 112
  pour une personne blessée ; signes qui doivent faire appeler et repères au
  repos (IFCE). Jamais de traitement : le seul conseil est d'appeler.
- **« Comment va … aujourd'hui ? »** (`today/checkIn.ts`, `CheckInCard` sous
  la semaine, sur l'appareil `daily_checkin_v1`) : un toucher par jour ; ne
  vaut que pour le jour même ; le coach en tient compte (`feelsToday` dans
  les faits) : il boite → pas de séance (lien Urgence), raide ou fatigué →
  léger, 30 min au plus. Gratuit, pas une relance (aucune notification, sauf le rappel du matin si on l'active).
- **Coach IA, sources** : chaque réponse cite au plus deux sources d'une
  liste FERMÉE (`SOURCE_IDS` : carnet, IFCE, Galops FFE, règlement FFE,
  RESPE, FEI, British Horse Society, AAEP), revérifiée par le serveur,
  affichée sous la réponse ; jamais d'URL ni d'organisme inventé. Depuis le
  2026-12-11, il répond à toute question du monde équestre (races,
  anatomie, disciplines, compétitions, matériel, histoire, métiers…) ; un
  fait incertain (date, record, chiffre, règle qui change) est dit incertain
  avec où le vérifier, jamais inventé. Les totaux de dépenses sont calculés par le
  serveur (`lib/coach/totals.ts`), jamais par le modèle. Jeu de cas à
  rejouer après tout changement du prompt (41 cas, ~0,025 $).
- **Âge du cheval** (`constraints.ts`, décision du 2026-12-12, seuils
  prudents à faire valider, âge à l'année près) : 3 ans ou moins 20 min,
  faible, ni obstacle ni côte ; 4 ans 30 min, sans séance soutenue (obstacle permis :
  cycles jeunes chevaux, décision du 2026-12-12) ; 5 ans 45 min,
  sans séance soutenue ; 20 ans et plus 45 min, sans séance soutenue ; 25 ans
  et plus 40 min, pas d'obstacle. Règles pour tous, jamais un verrou.
- **Gêne localisée** (`today/discomfort.ts`, « Où ? » dans `CheckInCard`) :
  dure jusqu'à « C'est passé » (21 j au plus), le coach allège toute la
  semaine ; au-delà de 3 jours, l'avis du vétérinaire. Sur l'appareil.
- **Avant un concours** (`agenda/competitionVaccine.ts`) : dernier vaccin
  noté comparé à la date ; l'app compare des dates, le livret fait foi.
- **Contacts de l'iPhone** (`lib/contactPicker.ts`, page Urgence) : module
  natif vérifié par `requireOptionalNativeModule` avant le `require` (un
  `require` d'expo-contacts sans natif est un plantage fatal en dev).
- **Exercices dessinés** (`coach/arenaFigures.ts`, `ArenaFigure`) : la figure
  sur une carrière 20 × 40 avec ses lettres, reconnue dans le titre ; rien en
  extérieur, à pied (sauf longe) ou sans déplacement. Bibliothèque et séance
  guidée.
- **« Mon cheval s'arrête »** (`coach/workPause.ts`, `app/work-pause.tsx`,
  ligne de l'onglet Coach ; onboarding : `horse-pause.tsx`, stepId
  « horse_pause », à la place de « tes jours » pour un cheval blessé ou au
  repos) : pourquoi, depuis quand, combien de temps, vétérinaire vu ; une
  question à la fois. Blessé/malade = blessure en cours ; repos/retraite =
  « au repos » (champs synchronisés) ; raison et dates sur l'appareil
  (`work_pause_v1`). Plan de Gin : vétérinaire pas vu → l'appeler d'abord ;
  jamais de diagnostic ni de traitement. « Il reprend le travail » note une
  reprise en douceur (1 à 6 semaines selon l'arrêt), puis « En forme ? ».
- **Question → programme** (`coach/questionIntent.ts`, sur l'appareil, sans
  IA ni coût) : une question à Gin qui parle d'un concours (date lue dans les
  9 langues, jamais devinée) ou d'un arrêt / d'une reprise affiche sous la
  réponse le bouton du programme (concours noté sinon formulaire du concours ;
  « {cheval} s'arrête » si on peut modifier le cheval). Événement
  `coach_intent_opened`.
- **Programmes de plusieurs semaines** (`coach/program.ts`, `app/program.tsx`) :
  préparer un concours (onglet Coach « Ses programmes », bouton « Préparer ce
  concours avec Gin » de la carte du concours ; phases bases → spécifique →
  mise au point → semaine du concours → récupération, au plus 12 semaines,
  check-list datée : engagement, vaccins, maréchal, matériel, veille,
  lendemain) et la reprise après un arrêt (marche et pied → pas et trot →
  retour au travail ; chaque semaine commence par une séance à pied pour la
  confiance). Chaque semaine = `weekPlan` avec `PhaseLimits`, qui ne font
  que RESSERRER les règles. Gratuit : jours, types, check-list ; Premium :
  exercices et « Tout ajouter au planning » (paywall `coach_program`).
  **Programmes sans échéance** (décision du 2026-12-10, pour ne plus monter à
  l'aveugle) : « Remise en forme » (`fitness`) et « Progresser : le plat / les
  obstacles / l'extérieur » (`focus`), 6 semaines (4 à 8), la dernière « de
  souffle » (plus courte, jamais soutenue) ; mêmes règles de sécurité, mêmes
  limites gratuit / Premium. Un seul point d'entrée : « Choisir un
  programme » (`app/programs.tsx`, ligne de « Ses programmes » de l'onglet
  Coach), qui liste tous les types ; l'onglet dit en une phrase ce que sont
  « Sa semaine » (les séances de cette semaine) et « Ses programmes » (un plan
  de plusieurs semaines vers un but). Événement `coach_program_chosen`.
  **Blocs** (décision du 2026-12-10 : le plus en Premium pour le revenu,
  un vrai socle gratuit ; `coach/programBlock.ts`, `programHistory.ts`,
  `nextBlock.ts`, table `program_blocks` : personnels, jamais visibles de
  l'équipe d'un cheval partagé, rls.sql section blocs-programme, script
  `blocs-programme-2026-12-10.sql` ; copie locale `coach_program_blocks_v1`,
  qui reste la source : sans la table, tout marche et les blocs partent dès
  qu'elle existe ; version la plus récente `updatedAt` gagnante entre
  appareils) : « Commencer ce
  programme » enregistre une PHOTO du bloc (jours, types, durées, exercices,
  rang) : rouvert (`/program?block=…`), il se montre tel qu'il a été
  commencé, jamais recalculé. Un seul bloc en cours par cheval (en commencer
  un autre arrête le premier ; ses séances au planning restent). Blessé, en
  soins ou au repos : le bloc est en pause, le vétérinaire décide. Le bloc
  suivant renouvelle les exercices, ajoute 5 min par séance (10 au plus,
  jamais au-delà des limites du jour) et change d'axe ; le travail à pied
  (`groundwork`) n'est jamais proposé d'office. La première séance de chaque semaine d'un programme « progresser » est
  toujours du cœur de l'axe (`FOCUS_CORE`, `firstTypes` des `PhaseLimits`) : à
  une séance par semaine, « le plat » n'est jamais du travail à pied.
  **Difficulté qui monte** (décision du 2026-12-12, `coach/exerciseLevels.ts`,
  table à faire relire par un enseignant) : chaque exercice du corps a un
  niveau 1 à 3 ; le premier exercice du corps suit la plage de la phase
  (`levels` des `PhaseLimits` : bases et reprise 1, travail ciblé 2 puis 2–3,
  souffle 1–2, remise en forme jamais au-delà de 2), le second reste varié
  (≤ 2). Aucun corps de séance ne revient dans un bloc ni depuis le bloc
  précédent (`bodyKey`, `usedBodies` de planWeeks, `avoidExerciseIds`).
  **Bilan de la reprise** : une fois la séance « semaine 1 » arrivée, « Par
  rapport à la semaine 1 ? » (Mieux / Pareil / Moins bien, `retestResult`
  du bloc, synchronisé ; événement `program_retest_given`) décale la
  difficulté de départ du bloc suivant d'un cran au plus (`nextLevelShift`,
  `levelShift` du bloc, entre -1 et +1), et le prochain bloc proposé le dit.
  **Sur mesure** (décision du 2026-12-12) : « Tu veux travailler quoi avec
  … ? » (gratuit, choix à toucher, `coach/exerciseSkills.ts` : chaque
  exercice du corps a ses compétences, table à faire relire ; les exercices
  de la compétence passent en premier, sans sortir des règles, du niveau ni
  du matériel ; `skill` gardé dans le bloc). Niveau du cavalier demandé en
  un toucher s'il manque. « Fait pour {cheval} : … » (`tailoredFor`) dit ce
  que le programme a pris en compte, jamais rien d'inventé. Semaines
  numérotées, phase seulement quand elle change, deux semaines visibles et
  le reste replié (`WeeksList`). **But écrit avec ses mots** (Premium du
  cavalier lui-même, accord IA, 10 par mois, `/api/coach/brief`, tâche
  « brief » du prompt) : Claude choisit seulement l'axe permis et la
  compétence et écrit une phrase ; le programme reste calculé par l'app ;
  compétence d'un autre axe ignorée, axe non permis refusé, symptôme →
  vétérinaire sans appel ; paywall `coach_program_brief`. Essai réel :
  `COACH_EVAL=1 npx vitest run src/lib/coach/eval/brief.live.test.ts`.
  Seuls les axes possibles
  pour ce cheval sont proposés (`possibleFocuses` : terrain, discipline,
  niveaux, santé ; jamais l'état du jour). Les exercices tournent avec la
  SEMAINE du jour visé, décalée du rang du bloc : chaque séance assemble
  l'échauffement, les deux exercices et le retour au calme de variantes
  différentes (`composeExercises`, coach/suggestion.ts ; 16 corps de séance
  par type au lieu de 4, tous déjà écrits) ; à une séance par semaine,
  aucun exercice du corps ne revient la semaine suivante ni dans un bloc de
  6 semaines (testé), sauf une reprise voulue : dans l'avant-dernière
  semaine, une séance montée reprend le corps d'exercices de la semaine 1
  « pour voir le progrès » (`withRetest`, `retest` gardé dans la photo du
  bloc). 5 variantes par type depuis le 2026-12-11 (25 corps
  de séance ; la 5e est à faire relire par un enseignant). Difficulté selon
  le Galop : un exercice peut exiger un niveau (`minRiderLevel` dans
  sessionContent.ts, « Galop 5 et plus » dans la bibliothèque) ; niveau
  inconnu = débutant ; `composeExercises` le remplace par le même rang d'une
  autre variante et l'IA ne reçoit que les exercices du niveau
  (`allowedExercises`, `riderLevel` des contraintes). Chaque séance du bloc à venir est
  revérifiée avec les règles de son jour (`blockSessionCheck` : il boite,
  gêne, vaccin, gel… → « Pas cette séance » sans « Suivre pas à pas », ou
  « En plus léger ») : la photo ne fait jamais faire ce que la semaine
  refuserait. « Remise en forme » n'est jamais soutenue ; « le plat » sans
  travail en côte. Gratuit : voir tous les
  programmes (jours, types), la check-list du concours, commencer un
  programme (6 semaines, tout le monde), la SEMAINE 1 COMPLÈTE de son TOUT
  PREMIER programme (exercices, « Suivre pas à pas », ajuster ses séances :
  `programDetailUnlocked`, `isFirstProgram`, arrêtés compris : arrêter puis
  recommencer ne la redonne pas ; décision du 2026-12-13), le suivre, une ligne de bilan et les semaines
  actives. Premium : les semaines suivantes en détail, « Suivre pas à pas »,
  tout ajouter au planning (case cochée par défaut au départ), 4 ou 8 semaines, « Adapter la
  suite » (seulement les semaines pas commencées ; semaine faite à moins de
  50 % → la suivante reprend la phase, jamais plus soutenue ; au planning,
  seules les séances que le bloc y avait mises pour la suite et pas encore
  faites sont remplacées — `blockPlannedFuture`, même jour et même activité —,
  jamais une séance créée ou faite par le cavalier), bilan détaillé et prochain bloc personnalisé (« Pour
  toi », raison tirée des séances ; verrouillé, il ne se montre au gratuit
  qu'après un premier bloc). Verrous d'AFFICHAGE seulement, voulus
  (tout est calculé sur l'appareil), même exception que le coach de la
  semaine. Paywall seulement au toucher (`coach_program` pour un concours,
  `coach_program_block` pour les autres, `coach_program_start`,
  `coach_program_length`, `coach_program_adapt`, `coach_program_summary`,
  `coach_program_next` ; jamais « jour J » hors concours). Fin de bloc : carte
  « Bloc terminé » de l'Accueil (`homeHelpCards`, après les notifications)
  jusqu'à l'ouverture du bilan ; le bilan fête (Gin, vibration, pas de
  confettis) seulement s'il y a eu des séances. Une séance notée pendant un
  bloc : la récompense dit « Son programme : X séances faites sur Y ».
  **« Ton programme »** (décision du 2026-12-13, `ProgramHeroCard`,
  `programNow`, `blockSessionMarks`) : LA carte d'un programme en cours,
  la même sur l'Accueil (à la place de la suggestion du jour et du gros
  bouton : un seul plan à la fois), en tête de l'onglet Coach, dans
  « Planifier ma semaine » et en tête de l'écran du programme : anneau
  (semaine X sur Y), la prochaine séance en grand, UN bouton (pas à pas en
  Premium, séance en direct sinon, jamais un paywall), la semaine en 7
  pastilles. Une séance d'un autre jour peut se faire aujourd'hui,
  revérifiée avec les règles d'AUJOURD'HUI ; jamais deux séances le même
  jour. Faite = séance de travail notée ce jour-là, ou un autre jour de la
  même semaine (en avance) ; entre le jour où l'on commence (`createdOn`) et
  le premier lundi, elle compte pour la semaine 1. En pause : la carte le
  dit, sans bouton. Jamais d'appel à Claude pour la semaine d'un programme.
  L'interface dit « programme », jamais « bloc » (le code garde `block`).
  **Audit du 2026-12-13 (règles)** : jamais plus de +10 % de minutes d'une
  semaine du programme à l'autre (`capWeeklyLoad`, la 1re non plafonnée ;
  si le programme commence en cours de semaine, la 1re semaine PLEINE sert de
  référence, sinon un départ le dimanche écrasait tout vers 20 min ; jamais
  sous 20 min) ; « Pourquoi cette séance » calculé (`sessionWhy`,
  jamais d'IA) ; « Je n'ai que 20 min » (même séance guidée resserrée) ;
  ajuster sans recalculer : « Changer de jour » (sa semaine, jour libre,
  revérifié), « Autres exercices » (même type et durée), « Version manège »
  pour une sortie (`moveBlockSession`, `replaceBlockSession` ; au planning,
  seulement les jours touchés, `onDays`) ; « Suivre pas
  à pas » seulement pour la semaine qui compte aujourd'hui
  (`blockWeekToday`) ; Premium : quand la semaine n'atteindra plus la moitié
  de ses séances, ou qu'elle est finie et jugée « Dur » au moins une fois
  sur deux séances faites, la suivante reprend la même étape, une fois par
  semaine, dit sans reproche (`autoHoldDue`, `heldReason`, `useAutoAdapt`,
  jamais pour l'aperçu `dev:`) ; après « Comment c'était ? », « Et {cheval},
  après la séance ? » (`HorseAfter`, `saveHorseAfter`, sur l'appareil) : il
  boitait → pas de séance 3 jours au plus (règle `after_lame`, lien
  Urgence), raide ou fatigué → le lendemain léger, 30 min au plus ; le
  « Comment va … » du jour l'emporte ; une séance notée avant de commencer ne compte pas
  (`createdDayBusy`) ; un seul programme conseillé partout
  (`recommendedProgram` : Premium, le personnalisé ; sinon l'objectif) ;
  « Créer son programme en quelques questions » (`app/program-setup.tsx`,
  `programSetup.ts` : 4 à 6 questions, longueur en Premium seulement, blessé
  → page de l'arrêt) ; pas de 2e monnaie (carottes écartées : la séance et
  le repos remplissent « Bouger ») ; un programme par cheval. Mesure :
  `program_setup_step/done`, `program_session_started/done` (1re séance,
  jours depuis le départ), `program_week_completed` (une fois chacun par
  programme, `programMetrics.ts`),
  `program_session_adjusted`.
  Fiche d'un programme : couverture en trois chiffres et première séance,
  réglages repliés (« Modifier »), bouton fixé en bas. « Choisir un
  programme » : le conseillé d'abord (objectif de l'onboarding, sinon l'axe
  de la discipline), le sur-mesure IA en dernier. « Mieux / Pareil / Moins
  bien ? » seulement si la séance de la semaine 1 refaite a été faite.
  Écran d'un bloc : une frise, une case par semaine (`blockWeekStrip` :
  active, en cours, passée sans séance en neutre, jamais rouge). Badge
  « Premier programme mené au bout » puis « 3 » (`completedProgramBlocks` :
  bloc fini, actif au moins une semaine sur deux, jamais un bloc arrêté).
  **Mis en avant** (décision du 2026-12-11, LA fonction de l'app) : ligne
  programme de la carte « Ton coach » de l'Accueil (bloc en cours, sinon
  invitation, `homeProgramRow`, événement `coach_program_entry`), « Ses
  programmes » avant « Sa semaine » dans l'onglet Coach, « Et ensuite : son
  programme » sur « Sa première semaine », et l'entraînement coché passe
  devant les soins pour le titre du paywall d'onboarding (`leadBenefitFor`).
  Événements `program_block_started/adapted/finished/stopped`,
  `program_block_summary_opened`, `guided_session_from_program`.
  **Premium pour ce cheval** (`subscription/horsePremium.ts`,
  `useHorsePremium`) : le contenu Premium du coach s'ouvre si le cavalier est
  Premium OU si le cheval est partagé et que son propriétaire l'est
  (`horse_owner_has_premium`, dernière réponse gardée hors ligne) : la DP, le
  coach ou le groom en profitent sur ce cheval (programmes, exercices,
  séances détaillées de la semaine via `detailUnlocked` de `WeekPlanCard`).
  Jamais pour un appel IA (semaine composée par Claude, questions) : le
  serveur vérifie l'abonnement du cavalier lui-même. Photos du journal
  d'un cheval partagé : toujours la règle du serveur (Premium du
  propriétaire, rls.sql), écart d'affichage côté app encore ouvert.
  `program_block_finished` part à la première ouverture du bilan, pas à
  la date de fin : un bilan jamais ouvert n'est pas compté.
- **Onglet Coach** (1.4.0, `app/(tabs)/coaching.tsx`, au centre de la barre,
  icône sifflet) : Gin, « Pose ta question à Gin… » (ouvre `coach.tsx`), ses
  programmes, puis sa semaine (`CoachWeek` de plan-week, sans en-tête), les exercices animés
  (`coach/showcase.ts`, une figure chacun) et la bibliothèque. Le Journal
  n'est plus un onglet : page `app/journal.tsx` (fiche du cheval, recherche,
  souvenirs, menu « … » du Planning) ; un onglet `hidden` de NativeTabs ne
  peut plus être ouvert, d'où la page. Gratuit : UNE séance détaillée en tout
  (`offeredDay`), jamais une par semaine.
- **Visite d'accueil et bulles** (`onboarding/tabTips.ts`, `WelcomeTour`,
  `TabTip`) : seulement pour un compte qui vient de finir l'onboarding
  (`enableTabTips`) ; 4 écrans une fois, puis (iOS) Gin passe d'onglet en
  onglet avec un halo (`tabAnchor`, zone de sécurité de l'ÉCRAN, pas de la
  page) et les bulles sont marquées vues ; sinon une bulle par onglet ; sur
  l'Accueil la bulle passe par `homeHelpCards` (une carte d'aide à la fois).
- **Coach IA, questions** : il répond aussi aux questions d'équitation à
  partir de la base de connaissances du prompt (en cache), jamais de
  diagnostic, de traitement ni de dose ; jeu de cas
  `COACH_EVAL=1 npx vitest run src/lib/coach/eval` (payant, quelques
  centimes) à rejouer après tout changement du prompt.

- **« La semaine de {cheval} »** (`today/weekNeeds.ts`, aperçu
  `horsetrack://dev-preview`) : carte de l'Accueil, 3 besoins : Bouger
  (jours avec séance ou repos, objectif réglable par cheval), Soigner (soin
  fait ou prévu, échéances à jour), Un moment à deux (souvenir). Jamais de
  pourcentage ; un besoin rempli reste rempli jusqu'au dimanche
  (`today/weekNeedsStore.ts`) ; semaine complète = tampon du Carnet de vie
  (`today/weekStamps.ts`), acquis pour de bon. Accueil = la semaine + le
  prochain soin ; flot, prochain badge et badges sur la fiche du cheval.
- **Audit du 2026-12-12 (règles apprises)** : la séance guidée ne dépasse
  jamais la limite du jour (`guidedSteps(ids, limitMin)`, `fitStepsToLimit` :
  étapes resserrées, 2 min au moins, dites « environ ») ; une séance guidée
  sans séance au planning se note à la fin (« Noter la séance », source
  `coach`) ; le gros bouton de l'Accueil revérifie la séance du programme
  avec `blockSessionCheck` ; la gêne localisée ne vaut que 21 jours dans un
  programme ; toute date lue du serveur passe par `parseServerDate`
  (colonnes `timestamp` sans fuseau) ; les appels payants du coach
  (suggestion, semaine, brief) se RÉSERVENT avant l'appel (`reserveCall` :
  verrou par compte, 3 en cours, 40 par jour) et la semaine du coach ne
  s'ouvre que pour un lundi ; un texte à pluriel ne s'écrit pas avec `{s}`
  dans les langues étrangères (formes neutres « Sessions : {n} »).
- **Un seul système de progression** : noter en 2 touchers → le cheval
  réagit (récompense) → la semaine se remplit → le flot de la saison et les
  badges → l'équipe applaudit. Deux visages, chacun son rôle (décision du
  2026-12-09) : la **mascotte du coach** (`CoachMascot`, `theme/mascot.ts` :
  cheval palomino en SVG, liste blanche, licol indigo du thème ; respire,
  cligne, parle et sautille via `talkKey`, immobile avec « Réduire les
  animations ») parle partout où le coach parle (accueil et réactions de
  l'onboarding, visite, carte du coach, fin de séance guidée, accord IA) ;
  le cheval de l'utilisateur reste le héros de SA semaine : sa photo, sinon son médaillon — initiale
  sur la couleur de sa robe (`HorseMonogram`, `theme/coats.ts`, contraste
  AA testé ; décision du 2026-12-08 : plus de dessin par robe, jugés
  « bizarres ») ; il scintille et sautille dans `WeekHorsePortrait` quand
  un besoin se remplit ; aussi dans la récompense et la carte du nouveau
  badge (`celebrateBadge`, même file que la récompense : jamais deux cartes).
  « Ajoute une photo » pour qui peut modifier le cheval. Pas d'illustration
  du cheval de l'utilisateur (dessins par robe retirés le 2026-12-08). Badges : un dessin par
  famille, anneau au métal du palier (`Milestone.tier`, `BadgeMedal` :
  bronze, argent, or étalés dans la famille ; terracotta pour un secret) ;
  la forme du flot (rubans pendants) reste au flot de la saison.
- **Scan IA d'un document** (« Scanner un document » dans le « + ») : la
  photo passe par `apps/api /api/scan` (Claude Haiku 5.5, jamais stockée) et
  revient en brouillon qui PRÉREMPLIT les formulaires de soin ou de
  dépense — jamais d'enregistrement automatique. Quota, accord et plafond de
  dépense côté serveur (`lib/scan/`, journal `coach_calls` kind « scan » /
  « scan_consent »). Politique de confidentialité : texte proposé dans
  docs/scan-ia-confidentialite-proposition.md, à valider. Deux
  interrupteurs : `SCAN_ENABLED=1` sur Vercel (éteint tant que la
  confidentialité et les étiquettes des stores ne citent pas les photos) et
  `SCAN_ENABLED` dans `lib/features.ts` (retire le bouton du build).
- **« À faire »** (`src/todos/`, table `todos`, rls.sql section a-faire) :
  pour aucun, un, plusieurs ou tous les chevaux ; levier de rétention, pas
  un argument payant ; jamais visible de l'équipe d'un cheval partagé. Un
  rappel par notification est permis, à placer dans le tableau des relances
  avec ses plafonds.
- **Évolution en photos** (`horses/photoTimeline.ts`,
  `app/horse/[id]/photos.tsx`) : photos du jour du journal, par mois, avant
  / maintenant.
- **Changer d'adresse e-mail** (Profil > Compte, `change-email-modal`) : mot
  de passe retapé, lien envoyé à la nouvelle adresse, rien ne change avant
  son ouverture. L'API écrit toujours à l'adresse de connexion
  (`getAuthEmail`), jamais à `public.users.email`.

## Relances (Premium, retour, avis) — une seule politique

Chaque relance a sa logique pure testée et ses plafonds ; ne jamais en
ajouter une sans la placer dans ce tableau :

- Paywall contextuel : quand on touche une limite (`openPaywall(placement)`).
- Carte rappels (`RemindersUpsellCard`) : compte gratuit qui note des soins,
  14 j de silence après fermeture.
- Relance Premium périodique (`premiumNudgeLogic.ts`) : gratuit, ≥ 3 jours et
  ≥ 3 activités ; puis 7 j, 14 j, 30 j ; 3 j de silence après tout paywall ;
  une par lancement.
- Passage à l'annuel : carte Premium du Profil pour un abonné mensuel.
- Offre de retour (`WinbackCard`) : anciens abonnés, code serveur.
- Fin d'essai : rappel programmé à l'achat (`trialLifecycle.ts`).
  Relances d'activation à J+1 (« ta première séance pas à pas »), J+3 (« ton
  premier rappel santé ») et J+5 (« sa semaine de séances ») de l'essai, 18 h,
  jamais après la fin de l'essai, seulement si les notifications sont déjà
  autorisées, toutes annulées dès qu'une fonction Premium a servi
  (`markPremiumActivated`) ; logique `trialNudgeLogic.ts`.
- Carte « Ton mois Premium » (`subscription/trialRecap.ts`, `TrialRecapCard`) :
  3 derniers jours de l'essai, faits de l'essai seulement ; une par essai
  après fermeture. Abonnement qui continuera : pas de bouton d'achat, et
  rien sans activité ; essai qui s'arrêtera : « Garder Premium »
  (paywall `trial_ending`).
- Retour d'inactivité (`comebackReminderLogic.ts`) : J+4 et J+11, repoussés
  à chaque ouverture, seulement si les notifications sont déjà autorisées.
- « Presque au palier » (`progress/nearGoalNudgeLogic.ts`, test A/B
  `near_goal_nudge`) : positive (« Floy est à une semaine du flot
  d'argent », ou un badge à un pas), jamais une menace ; un seul ruban
  manquant, semaine pas encore comptée ; une par semaine au plus, demain
  18 h, reprogrammée à chaque ouverture, jamais un dimanche, seulement si les
  notifications sont déjà autorisées ; témoin : aucune.
- Dimanche 19 h « Ta semaine avec … » (`lib/weeklySummaryLogic.ts`,
  `scheduleWeeklySummary`) : une par semaine, cheval actif, seulement si les
  notifications sont déjà autorisées ; ouvre « Planifier ma semaine »
  (`app/plan-week.tsx`, reprend la semaine passée en un toucher). Jamais de
  pourcentage ni de reproche ; elle salue l'activité la plus régulière de
  la semaine (« Belle régularité : 3 séances de plat »), sans notification
  de plus. Bloc de programme en cours : elle annonce sa semaine qui vient
  (« Semaine 3 sur 6 de son bloc : « Travail ciblé » ») et ouvre le bloc ; aucune
  notification propre aux blocs. Le rappel de séance propose « C'est fait »,
  « Jour de repos » et « Reporter à demain » (pas une relance de plus).
- Rappels de couverture (`weather/rugReminder.ts`, `scheduleRugReminders`) :
  ÉTEINTS par défaut, activés dans Profil > Réglages ; seulement si les
  notifications sont déjà autorisées et le cheval possédé. 18 h si la nuit
  sera froide (≤ 5 °C) ou fraîche (≤ 10 °C) avec pluie ou vent fort, 8 h le
  lendemain si la journée monte à 15 °C ou plus ; 2 par jour au plus,
  reprogrammés à chaque ouverture. Jamais quelle couverture mettre.
- Séance guidée en arrière-plan sans la voix (`coach/guidedRunner.ts`,
  `scheduleGuidedStepNotifications`) : une notification par changement
  d'étape (12 au plus), seulement si les notifications sont déjà autorisées,
  annulées au retour dans l'app (la séance rattrape alors le temps passé) et
  au démarrage. Pas une relance : elles suivent la séance lancée.
- Check-list d'un concours (`checklistReminders`, coach/program.ts) :
  seulement quand le cavalier touche « Me rappeler chaque étape » sur le
  programme du concours ; 9 h le jour de chaque étape à venir (6 au plus par
  concours) ; « les retirer » les annule.
- Rappel du matin (`today/morningCheckIn.ts`, `scheduleMorningCheckIn`) :
  ÉTEINT par défaut, activé dans Profil > Réglages ; 8 h chaque jour,
  « Comment va … aujourd'hui ? », ouvre l'Accueil ; seulement si les
  notifications sont déjà autorisées, cheval possédé. Jamais un reproche.
- Bilan du mois (`monthlyReportReminderLogic.ts`) : notification le 1er à
  10 h, une par mois, cheval possédé, seulement si les notifications sont
  déjà autorisées ; ouvre le rapport (aperçu en gratuit).
- Promo de l'offering (`offeringPromo.ts`, `app/promo-offer.tsx`) : bandeau
  du paywall tant que les métadonnées de l'offering RevenueCat courante
  portent une promo non expirée (fin vérifiée sur l'appareil, montants
  seulement s'ils correspondent au prix du store) ; et UNE fois par appareil,
  l'écran de l'offre à la sortie gratuite de l'onboarding (montants vérifiés
  obligatoires). Fermeture visible immédiatement, jamais pour un abonné.
  iOS seulement (code d'offre App Store) : Android ne la voit que si les
  métadonnées portent `"platforms": ["ios", "android"]` avec un code Google.
- Bilan de l'année (Wrapped, `YearReviewBanner`, carte de la fiche du
  cheval) : du 1er décembre au 15 janvier seulement (`featuredReviewYear`) ;
  sa seule notification est celle ci-dessous. Les écrans Premium du Wrapped
  (budget, comparaison) ne sont qu'un aperçu verrouillé, jamais un paywall
  qui s'ouvre seul.
- Notification du Wrapped (`review/wrappedReminderLogic.ts`) : UNE par an,
  le 2 décembre à 18 h (ou le lendemain 18 h si l'app est ouverte plus
  tard), jamais le 1er janvier ni après le 10 janvier ; seulement si les
  notifications sont déjà autorisées, cheval possédé avec assez de données
  (`hasYearReview`) ; annulée dès que le Wrapped est ouvert.
- Verrous du gratuit resserré (`OlderHistoryCard`, `RideMonthStatsCard`,
  2e objectif) : affichés là où la limite est atteinte, jamais en relance.
- E-mails de cycle de vie (`apps/api/src/lib/lifecycleEmails.ts`, cron
  quotidien) : bienvenue (J0–J2), premier soin (J3–J6, aucun soin noté),
  retour (14 à 60 jours sans rien noter, une fois par période) ; un e-mail
  par jour au plus, lien de désinscription obligatoire, éteint tant que
  `LIFECYCLE_EMAILS_ENABLED` ≠ "true".
- Souvenirs « Il y a un an… » (`agenda/memories.ts`, `MemoryCard`,
  `MEMORIES_ENABLED`) : carte de l'Accueil (créneau `memory`), 1 à 5 ans
  jour pour jour, ou un mois avec photo ; 3 jours par souvenir, plus jamais une fois
  fermé ; respecte l'historique du gratuit resserré ; aucune notification.
- Bravo (`community/bravo.ts`, `TEAM_BRAVO_ENABLED`) : applaudissement du fil
  sur une séance ou un souvenir d'un cheval partagé ; le dernier reçu
  (7 jours) s'affiche une fois sur « La semaine de … », aucune notification.
- Planifier la prochaine (`sessions/nextSession.ts`) : dans le bandeau de la
  séance cochée seulement, et seulement si rien n'est prévu pour ce cheval.
- Échec de paiement (`BillingIssueBanner`, webhook BILLING_ISSUE) : bandeau
  en tête de l'Accueil tant que le store signale l'incident, non fermable
  (ce n'est pas une relance commerciale) ; un e-mail transactionnel par
  incident.
- Avis App Store (`reviewPromptLogic.ts`) : ≥ 7 jours, après 3 moments
  positifs, 120 j entre deux. Moments : séance faite, export, partage,
  invitation, document, badge ouvert en grand, Wrapped vu jusqu'au bout.
- Parrainage (`referralNudgeLogic.ts`, carte de l'Accueil) : ≥ 10 jours,
  ≥ 5 moments positifs, 30 j de silence après fermeture ou ouverture, 4 par
  an, plus jamais après 2 fermetures.
- Notifications du planning (`apps/api/src/lib/planningPush.ts`, Écurie Pro
  en pause) : événementielles, une par événement et par personne, 60 par
  heure et par expéditeur, jamais à l'auteur.

## Onboarding et rétention

- Objectif : comprendre la valeur en moins de 30 s. Chaque écran doit soit
  apporter de la valeur, soit être indispensable ; sinon il est facultatif ou
  supprimé. Questions à choix : un toucher, pré-sélection quand c'est sûr.
- On mesure avant de couper : chaque écran d'onboarding envoie
  `onboarding_step_viewed` avec un `stepId` stable (`OnboardingStepId`,
  `onboarding/options.ts`) — ne jamais renommer un identifiant existant.
- Onboarding 1.4.0 : test A/B `onboarding_rhythm` (allumé, 50/50) — écran
  « À quel rythme bouge … ? » après le nom du cheval (charge de travail =
  objectif « Bouger »). Numéros d'étapes dans `onboarding/steps.ts`
  (`useOnboardingSteps`), jamais en dur.
- Premier lancement = premier succès : après l'onboarding, l'Accueil montre
  le cheval créé et une action immédiate (première séance, premier rappel).
- Rétention J1/J7/J30 : calculée sur `app_opened` dans PostHog ; les rappels
  (séances, soins) sont le levier principal — ne jamais demander la
  permission de notification sans contexte.

## Ergonomie et placement

- Une action fréquente se fait en 2 touchers au plus depuis l'Accueil
  (« + » partagé, `QuickAddSheet`).
- Fluidité (1.4.0) : la séance s'ouvre par-dessus l'Accueil comme le soin
  et le souvenir (`sessions/useSessionForm.ts`, même hook que le Planning) ;
  un soin noté est daté d'aujourd'hui (`recordedCareForm`) ; types de séance
  et de souvenir : les 4 plus notés + repos, le reste derrière « Plus de
  types » (`ActivityChoiceChips`) ; le « + » trie chaque section selon
  l'usage, par paliers de 3 choix, ordre figé pour le lancement
  (`quickAddOrder.ts`), « Séance en direct » ne bouge jamais.
- Une fonctionnalité vit là où on la cherche : ce qui concerne un cheval
  dans sa fiche (`HorseHub`), le quotidien sur l'Accueil, les réglages dans
  le Profil. Un même formulaire n'existe qu'une fois (réutiliser).
- Chaque liste a un état vide qui dit quoi faire, avec le bouton pour le
  faire ; chaque chargement a un squelette (`Skeleton`), jamais un écran vide.
- Toute liste qu'on range (tâches, check-lists) se réordonne au doigt avec
  `ReorderableList` (appui long, glisser ; VoiceOver « Monter » /
  « Descendre » ; la page arrête de défiler via `Screen`). Jamais de flèches.
- Simplifier = retirer avant d'ajouter (décision du 2026-12-08) : une seule
  action principale par carte (« Aujourd'hui » vide : une phrase, « Planifier
  une séance » ; la séance en direct reste dans le « + ») ; météo sans carte
  de plus pour le créneau « pour monter » ; fiche du cheval : flot puis
  badges (toute la progression ensemble), administratif replié en une ligne
  « Dossier ». Les émojis d'humeur du Journal restent (voulus).
- **Un écran, une question, un gros bouton** (décision du 2026-12-12) :
  Accueil = séance d'aujourd'hui en grand (`today/homeHero.ts`,
  `HomeHeroCard` : « Suivre pas à pas » avec le détail Premium, sinon
  « Démarrer la séance » en direct, jamais un paywall), sinon la carte « Ton
  coach » (un seul gros bouton « Planifier cette séance », programme
  dessous) ; puis « Comment va … », la semaine, « Aujourd'hui » seulement
  s'il reste autre chose. Ordre figé en tête : paiement, synchro, « À
  surveiller », alerte météo. Programme en cours : « Ton programme » à la
  place de tout le reste (voir Programmes). Onglet Coach : programme en
  cours → « Ton programme » tout en haut ; sinon « Choisir un programme
  pour … » en gros bouton ; « … s'arrête ? » sous la semaine. Séance
  guidée : « Retour » propose de continuer en arrière-plan ou d'arrêter
  sans noter.
- Accueil court : une seule carte d'aide à la fois (notifications, puis
  météo à activer, puis « Ton avis » au 3e jour une seule fois, puis conseil du jour) et pas de bilan de la semaine vide
  (`today/homeHelpCards.ts`). Toute nouvelle carte d'aide s'y range.

## Design et ressenti premium (iOS d'abord)

- **Espacement** : grille de 4/8 pt (`gap-1`, `gap-2`, `gap-3`, `gap-4`,
  `p-5`, `gap-6`, `gap-8`). Pas de nouvelles valeurs « entre-deux »
  (`gap-1.5`, `p-3.5`, `gap-2.5`) ; les existantes se corrigent quand on
  retouche l'écran.
- **Charte « Indigo Lin »** (`Design/DESIGN.md`) : palette par défaut
  `indigo-lin` (fond lin, cartes blanches, indigo pour les actions,
  terracotta pour l'accent), sombre « Écurie de nuit ». Les 5 autres
  palettes restent au choix. Écarts voulus : terracotta `#b4532f` et texte
  secondaire `#6f675f` (AA), pervenche sombre `#a0a8ff`, échelle typo d'iOS.
- **Progression** : jamais culpabilisante, un repos vaut une séance ; une
  seule série partout (`streakSummary`, lib/progress.ts) ; tout badge obtenu
  est fêté (`MilestoneWatcher`) ; badges à paliers rapprochés, premiers
  paliers faciles, prochain badge sur la fiche avec ce qu'il reste, objectif
  suivant annoncé après chaque badge. Progression de départ toujours réelle
  (jamais de faux tampons) ; un palier atteint reste acquis.
- **Flot de la saison** (« rosette » en anglais et dans le code,
  identifiants `rosette-*` inchangés ; `progress/seasonRosette.ts`,
  `RosetteCard` en tête de la fiche) : une FRISE lisible (`FlotTrack`,
  décision du 2026-12-08, l'anneau à pétales ne se comprenait pas) : une
  case par semaine active, groupées par 4 et fermées par un flot dessiné en
  SVG (`FlotIcon`) au métal du palier, pâle tant qu'il n'est pas gagné ;
  saison = trimestre civil, mêmes règles que la série ; bronze 4, argent 8,
  or 12 ; vitrine des saisons passées ;
  calculé des données synchronisées (jamais local), aucun trou pour une
  semaine vide. Badges « Flot de bronze/d'argent/d'or » sur la meilleure
  saison.
- **Typo** : titres et chiffres clés en `font-display` (Fraunces SemiBold) ;
  le mot mis en avant d'un titre en `font-display-italic` + `text-accent` ;
  jamais `font-display` avec `font-bold`. Corps en DM Sans : toujours
  `Text`/`TextInput` de `@/components/AppText`, jamais ceux de react-native. Échelle :
  11 / 13 / 15 / 17 / 20 / 24 (`text-title2`, titres de sous-écrans) / 28 / 34 ; jamais `text-xs`, `text-sm`, `text-base`, `text-lg` ni `text-2xl` (testé). Un seul `text-3xl` par écran.
- **Formes** : cartes `rounded-card` (26 pt), boutons en pilule
  (`rounded-full`, 54 pt pour le principal), champs `rounded-field` (16 pt).
- **Couleurs** : jetons du thème uniquement (`bg-surface`, `text-danger`,
  `useThemeColors()`), jamais d'hexadécimal ni de `text-red-500` ; contraste
  AA vérifié par `palettes.test.ts`. Catégories : `cat-seance`, `cat-soin`,
  `cat-journal`, `cat-repos`, `cat-planning` (même sens partout ; en icône
  ou pastille, jamais sous du texte blanc) : `theme/categories.ts`,
  `CategoryAccent`, `IconChip`.
- **NativeWind et `shadow-card`** : l'app plante (« Couldn't find a
  navigation context ») quand un élément réutilisé par React change de
  classes alors qu'il porte, gagne ou perd `shadow-card`. Deux cas vus :
  un onglet sélectionné qui alterne l'ombre (la mettre en `style` en ligne),
  et une page qui en remplace une autre à la même place (donner une `key`
  différente à la racine de chaque page, cf. sous-pages du Profil).
- **Formulaires en feuille** : séance, rendez-vous, dépense et souvenir
  s'ouvrent dans `FormSheet` (`components/FormSheet.tsx`, Modal par-dessus la
  page, fond non fermable au toucher). Le calque des sélecteurs
  (`PickerOverlaySlot`) y est remonté : tout nouveau formulaire à champs de
  date passe par `FormSheet`, jamais inséré dans la page.
- **Chaque interaction répond** :
  - pression : `usePressScale` sur les cartes et boutons principaux
    (`PrimaryButton` le fait déjà, avec `hapticTap`) ;
  - haptique (`@/lib/haptics`) : `hapticSelection` pour un choix,
    `hapticTap` pour une action, `hapticSuccess` / `hapticError` pour un
    résultat ; jamais en continu ;
  - apparition : `FadeInView` (délais plafonnés) ; repli/dépli :
    `animateNextLayout()` ; écrans : animations natives d'expo-router
    (`slide_from_right`, `modal`) ;
  - récompense après saisie (1.4.0, `today/saveReward.ts`, `SaveRewardHost`) :
    après un soin, un souvenir ou une séance faite créés, `celebrateSave()`
    montre 4 s ce que la saisie a changé (besoin de la semaine rempli, jours
    actifs, parfois un fait réel du mois) ; confettis pour une semaine
    complète seulement, jamais avec « Réduire les animations » ;
  - attente : squelette ou libellé d'état (« Un instant… ») et bouton
    désactivé ; validation : `hapticSuccess` + message ou écran de réussite.
- Animations : `Animated` avec `useNativeDriver: true` pour le simple
  (apparition, pression) ; Reanimated 4 (installé, cf. `SwipeableRow`) permis
  partout pour ce qui suit le doigt ou s'enchaîne (glisser, rebond,
  transitions partagées) — l'app tourne en build de développement, plus sur
  Expo Go. Durées 200–400 ms, `Easing.out`. Toujours respecter
  `prefersReducedMotion()`.
- **Anti « look IA générique »** : pas de dégradés violets, pas d'emoji
  décoratifs, pas d'ombres lourdes empilées, pas de textes vagues. On montre
  le cheval de l'utilisateur (photo, nom) dès qu'on l'a.
- Photos : `Image` de `@/components/AppImage` (cache + fondu), jamais celle
  de `react-native`.

## Analytics et tests A/B

- Événements : `track()` de `lib/analytics.ts`, typés par `AnalyticsEvent`
  (ajouter le nom à l'union avant de l'utiliser). Jamais de donnée
  personnelle (email, nom de cheval) dans les propriétés.
- Tunnel clé à préserver : `onboarding_step_viewed` (dont « result » puis
  « plan », 1.4.0) → `onboarding_completed`
  → `paywall_viewed` → `paywall_plan_selected` → `paywall_cta_tapped` →
  `purchase_completed` ; plus `paywall_dismissed`, `free_tier_chosen`, et
  l'usage des fonctionnalités (`session_created`, `reminder_created`,
  `coach_question_asked`…). Toute nouvelle fonctionnalité envoie au moins un
  événement d'usage.
- Chaque événement porte `build_channel` (profil EAS, `development` sous
  Metro) et `$session_id` (UUIDv7, `lib/analyticsContext.ts`) : toute
  analyse PostHog EXCLUT `build_channel` ∈ development, preview, simulator,
  unknown (jamais « = production » : les versions d'avant la 1.4.0
  n'envoient pas la propriété). `session_created`
  exige sa `source` et compte une saisie par `batch_index = 0` ; les
  plantages partent en `app_crashed` (jamais le message), Sentry n'a pas
  de clé.
- Tests A/B seulement là où le volume permet de conclure (onboarding,
  paywall ; environ 380 nouveaux comptes par mois) ; ailleurs, comparer
  avant/après dans PostHog plutôt que d'ajouter du code de test. Une
  expérience se déclare dans `EXPERIMENTS` (`lib/experiments.ts`), se lit
  par `variant("clé")` ; le témoin est la première variante et reproduit le
  comportement actuel.
- Tests de prix : uniquement via RevenueCat Experiments (offres différentes) ;
  l'app lit `offerings.current` et affiche le prix du store, sans code.

## Performance

- Listes qui grandissent avec l'usage : par pages (`LIST_PAGE_SIZE`,
  `ShowMoreButton`) ou `FlatList` ; jamais un `.map()` sur toute la
  collection. Les totaux se calculent sur tout, l'affichage est paginé.
- Local d'abord : les écritures `localStore` sont synchrones, ne pas en
  ajouter dans un rendu ou une boucle. Mesures de démarrage : `startupTrace`.
- Pas de `console.log` hors `__DEV__`.

## Chasse aux bugs

1. Reproduire, puis trouver la **cause racine** avant de patcher ; l'écrire
   dans le message de commit.
2. Écrire d'abord le test qui échoue (vitest, logique pure séparée du
   composant, comme `paywallLogic.ts`), puis corriger.
3. Toujours traiter : hors ligne, store muet (prix absents), données vides,
   1 vs N chevaux, cheval partagé ou verrouillé, abonné / essai / gratuit /
   Premium offert, palettes sombres, anglais, « Réduire les animations »,
   VoiceOver (`accessibilityLabel`, `accessibilityRole`).
4. Vérifier avant de dire « fini » : `pnpm --filter @cheval/mobile test`,
   `npx tsc --noEmit` et `npx eslint <fichiers>` dans `apps/mobile`.

## Outils

- Playwright MCP : voit le site vitrine (`apps/web`) et les pages de l'API
  (`/admin`, `/cgu`, `/confidentialite`) ; l'app mobile n'a pas de build
  web, elle se vérifie sur simulateur iOS.
