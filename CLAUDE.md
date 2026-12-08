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
`src/i18n/en.ts` (un test le vérifie).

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

- Gratuit (1 cheval), **Premium** (`grand_prix`), **Écurie Pro**
  (`ecurie_pro`, cf. docs/ecurie-pro.md). Les produits Pro portent aussi
  l'entitlement Premium : `isActiveOrTrialing` reste vrai pour un compte Pro ;
  `isPro` n'ajoute que les avantages Pro.
- Toute limite liée à une formule est appliquée côté serveur (rls.sql,
  apps/api/src/lib/plans.ts) ET reflétée dans l'app (subscription/logic.ts) —
  jamais seulement dans l'app.

- **Décisions du 2026-11-13 (1.3.0)** : les nouveautés sont Premium. Créneau
  « pour monter » de la météo : Premium (les alertes restent gratuites).
  Coach IA : 3 questions offertes en tout à un compte gratuit
  (`coach/allowance.ts`, serveur). Séance en direct (GPS, relecture, carte,
  export) : GRATUITE pour tous, anciens et nouveaux comptes — lancée et
  annoncée gratuite en 1.2.0 ; seule la sécurité en balade (alerte à un
  proche) reste Premium. Ne jamais la verrouiller. Essai : 1 mois, inchangé.
  Invitation : un compte gratuit invite UNE personne par cheval en lecture
  seule (rôle `VIEWER`) ; les rôles qui écrivent restent Premium, et passer un
  VIEWER à un autre rôle demande Premium (`lib/shareRoles.ts`, rls.sql
  section invitation-gratuite).
- **Gratuit resserré (décision du 2026-11-16, 1.3.0)** : pour les seuls
  comptes GRATUITS créés à partir du 2026-11-20 (`FREE_TIER_V2_SINCE`,
  `subscription/freeTier.ts`, même date dans `rider_free_tier_restricted`,
  rls.sql section objectifs-gratuits) : historique et journal affichés sur
  90 jours (limite d'affichage seulement : masquer côté serveur ferait
  supprimer les lignes des appareils par la synchro), un objectif à
  la fois (aussi refusé côté serveur). « Mon année » était Premium en
  1.3.0 ; depuis la 1.3.2 elle est GRATUITE pour tous (décision du
  2026-11-29, Wrapped en story, `app/wrapped.tsx`, `review/wrapped.ts`) :
  seuls le budget de l'année et la comparaison avec l'année d'avant sont
  Premium, et le budget n'apparaît qu'à qui a `manage_expenses`. Les comptes
  plus anciens et les chevaux partagés ne sont jamais concernés. Nouveautés
  Premium pour tous : bilan du mois des sorties (`RideMonthStatsCard`, la
  séance en direct reste gratuite), rapport du mois en aperçu gratuit.
- **« À faire » (décision du 2026-11-20, 1.3.0)** : liste de tâches
  personnelle, pour aucun, un, plusieurs ou tous les chevaux (`src/todos/`,
  table `todos`, rls.sql section a-faire). GRATUITE et sans limite : c'est un
  levier de rétention quotidien, pas un argument payant. Jamais visible de
  l'équipe d'un cheval partagé. Pas de rappel par notification en 1.3.0 (à
  placer dans le tableau des relances le jour où il existe).
- **« La semaine de {cheval} » (1.4.0, pour tout le monde, décision du
  2026-12-04 ; les Premiers pas quittent l'Accueil)** : carte de l'Accueil
  qui remplace celle de la série (photo du
  cheval, dessin de sa robe sans photo), 3 besoins de la semaine : Bouger
  (jours avec séance ou repos, objectif réglable par cheval), Soigner (soin
  fait ou prévu, échéances à jour), Un moment à deux (souvenir). GRATUITE.
  Jamais de pourcentage ; un besoin rempli reste rempli jusqu'au dimanche
  (verrou et objectif sur l'appareil, `today/weekNeedsStore.ts`) ; semaine
  complète = tampon du Carnet de vie (`today/weekStamps.ts`), acquis pour de
  bon. Logique dans `today/weekNeeds.ts` ; aperçu `horsetrack://dev-preview`.
- **Un seul système de progression (décision du 2026-12-04, 1.4.0)** :
  noter en 2 touchers → le cheval réagit (récompense) → la semaine se
  remplit → la rosette de la saison et les badges → l'équipe applaudit.
  Le cheval de l'utilisateur est la MASCOTTE (pas de personnage inventé) :
  `WeekHorsePortrait` (respire, scintille selon l'humeur, sautille quand un
  besoin se remplit), aussi dans la récompense et la carte du nouveau badge
  (`celebrateBadge`, même file que la récompense : jamais deux cartes).
  Un seul dessin par robe (décision du 2026-12-08, `neoArtKey`) : la pose
  de la robe passe avant toute pose d'humeur, l'humeur se dit par
  l'animation ; images dans `assets/living/neo`. La photo reste la vraie
  mascotte (portrait de la semaine : « Ajoute une photo » pour qui peut
  modifier le cheval). Pas de nouvelles images par humeur ; un cheval en
  calques ou Rive seulement si les données montrent que les comptes sans
  photo décrochent. Badges : un dessin par famille, anneau au métal du
  palier (`Milestone.tier`, `BadgeMedal`, mêmes métaux que la rosette :
  bronze, argent, or étalés dans la famille ; terracotta pour un secret) ;
  la forme du flot (rubans pendants) reste à la rosette de la saison. Écran
  « la robe » de l'onboarding allumé (`COAT_STEP_ENABLED`). Accueil = la
  semaine + le prochain soin ; prochain badge, rosette et badges sur la
  fiche du cheval ; le défi du mois est RETIRÉ (doublon de la rosette).
- **Scan IA d'un document (décision du 2026-12-04, 1.4.0)** : « Scanner un
  document » dans « + » de l'Accueil (facture, ordonnance, carnet de
  vaccins) ; la photo passe par `apps/api /api/scan` (Claude Haiku 5.5,
  jamais stockée) et revient en brouillon qui PRÉREMPLIT les formulaires
  existants de soin ou de dépense — jamais d'enregistrement automatique.
  3 scans offerts à un compte gratuit, puis Premium ; 40 par mois en
  Premium ; quota, accord et plafond de dépense côté serveur
  (`lib/scan/`, journal `coach_calls` kind « scan » / « scan_consent »).
  Politique de confidentialité : texte proposé dans
  docs/scan-ia-confidentialite-proposition.md, à valider. Deux
  interrupteurs : `SCAN_ENABLED=1` sur Vercel (éteint tant que la
  confidentialité et les étiquettes des stores ne citent pas les photos) et
  `SCAN_ENABLED` dans `lib/features.ts` (retire le bouton du build).
- **Évolution en photos (1.4.0, fiche du cheval)** : les « photos du jour »
  du journal, par mois, et une comparaison avant / maintenant
  (`horses/photoTimeline.ts`, `app/horse/[id]/photos.tsx`). Voir ses photos
  est gratuit ; en ajouter reste Premium (paywall `journal_photo`), via le
  même formulaire de souvenir. Gratuit resserré : 90 jours comme le Carnet
  de vie.
- **Changer d'adresse e-mail (1.4.0, Profil > Compte)** :
  `change-email-modal` ; mot de passe retapé, lien envoyé à la nouvelle
  adresse, rien ne change avant son ouverture. L'API écrit toujours à
  l'adresse de connexion (`getAuthEmail`), jamais à `public.users.email`.
- **Rétrocompatibilité des droits (règle absolue)** : un abonné existant ne
  perd jamais une fonctionnalité. Les partages existants gardent leurs droits
  d'avant (`horse_collaborators.fullAccess`, rôle `LEGACY` dans rls.sql) ; les
  droits par rôle ne s'appliquent qu'aux nouvelles invitations ; le
  propriétaire peut « Appliquer les droits de … » depuis l'écran Équipe. Toute
  évolution de droits ou de RLS se rejoue sur l'ancien état de la prod (un
  schéma d'avant, ex. c315fbd) et se couvre par un test `test:rls`.
- **Écurie Pro est en pause dans l'app** (`PRO_ENABLED = false`,
  `lib/features.ts`) : la 1.2.0 ne propose que Premium. Base, API et /gestion
  restent en place ; aucun écran de l'app n'y mène. Ouvert à Premium (jamais
  à retirer) : créneaux réguliers (`horse_owner_has_premium`, v2-9), rapport du
  mois en PDF, export des dépenses (PDF, CSV). Tâches, frais, Vue écurie et
  achat Pro restent derrière l'interrupteur.
- Écurie Pro v2 (cf. docs/ecurie-pro-v2-cahier-des-charges.md) : tables
  `ride_slots` (créneaux récurrents), `stable_tasks` /
  `stable_task_completions`, `participation_fees` (suivi seulement, jamais de
  paiement), `planning_notifications` (journal). L'espace gestionnaire web
  (`apps/web`, `/gestion`) est en lecture seule et n'utilise que la clé anon :
  les règles RLS décident de ce que chacun voit.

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
- Carte « Ton mois Premium » (`subscription/trialRecap.ts`, `TrialRecapCard`) :
  3 derniers jours de l'essai, faits de l'essai seulement ; une par essai
  après fermeture. Abonnement qui continuera : pas de bouton d'achat, et
  rien sans activité ; essai qui s'arrêtera : « Garder Premium »
  (paywall `trial_ending`).
- Retour d'inactivité (`comebackReminderLogic.ts`) : J+4 et J+11, repoussés
  à chaque ouverture, seulement si les notifications sont déjà autorisées.
- « Presque au palier » (`progress/nearGoalNudgeLogic.ts`, test A/B
  `near_goal_nudge`, décision du 2026-12-01 ; suit la rosette depuis le
  2026-12-04) : positive (« Floy est à une semaine de la rosette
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
  de plus. Le rappel de séance propose « C'est fait »,
  « Jour de repos » et « Reporter à demain » (pas une relance de plus).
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
  cheval) : du 1er décembre au 15 janvier seulement
  (`featuredReviewYear`), aucune notification. Les écrans Premium du
  Wrapped (budget, comparaison) ne sont qu'un aperçu verrouillé, jamais
  un paywall qui s'ouvre seul.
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
- Cheval vivant (éteint le 2026-12-02, pas assez abouti ; `LIVING_HORSE_ENABLED`) : carte de l'Accueil
  et widget « Mon cheval », humeur sans jamais de tristesse. Geste du jour
  (`horses/gestures.ts`) : un toucher, compte pour l'humeur seulement (ni
  série, ni badges, ni stats), aucune notification. Fer porte-bonheur : dit
  sur la carte quand il tient la série (`jokerHolding`), jamais de « série
  perdue ».
- Souvenirs « Il y a un an… » (`agenda/memories.ts`, `MemoryCard`, leur
  propre interrupteur `MEMORIES_ENABLED`, allumé en 1.4.0) : carte de l'Accueil (créneau `memory`), 1 à 5 ans jour pour
  jour, ou un mois avec photo ; 3 jours par souvenir, plus jamais une fois
  fermé ; respecte l'historique du gratuit resserré ; aucune notification.
- Bravo (`community/bravo.ts`, `TEAM_BRAVO_ENABLED`, allumé en 1.4.0) : applaudissement du fil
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
- Notifications du planning (`apps/api/src/lib/planningPush.ts`, Écurie Pro) :
  événementielles, pas des relances — séance attribuée, « a monté »,
  annulation, nouveau créneau ; une par événement et par personne, 60 par
  heure et par expéditeur, jamais envoyées à l'auteur. Les tâches d'écurie
  n'en envoient aucune.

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
- Accueil court : une seule carte d'aide à la fois (notifications, puis
  météo à activer, puis conseil du jour) et pas de bilan de la semaine vide
  (`today/homeHelpCards.ts`). Toute nouvelle carte d'aide s'y range.

## Design et ressenti premium (iOS d'abord)

- **Espacement** : grille de 4/8 pt (`gap-1`, `gap-2`, `gap-3`, `gap-4`,
  `p-5`, `gap-6`, `gap-8`). Pas de nouvelles valeurs « entre-deux »
  (`gap-1.5`, `p-3.5`, `gap-2.5`) ; les existantes se corrigent quand on
  retouche l'écran.
- **Charte « Indigo Lin »** (1.4.0, `Design/DESIGN.md`, plan dans
  `docs/refonte-indigo-lin-plan.md`) : palette par défaut `indigo-lin` (fond
  lin, cartes blanches, indigo pour les actions, terracotta pour l'accent),
  sombre « Écurie de nuit ». Les 5 autres palettes restent au choix. Écarts
  voulus à la charte : terracotta `#b4532f` et texte secondaire `#6f675f`
  (AA), pervenche sombre `#a0a8ff` (moins violette), échelle typo d'iOS
  gardée. Carte du cheval vivant : reste bleu nuit (« carte forte », dessins
  à fond incrusté). Accueil : jauge « Ta journée avec … » retirée en 1.3.2
  (décision du 2026-12-02 : on ne comprenait pas comment gagner des %, à
  retravailler ; calcul gardé dans `wellbeingToday`), série de la semaine
  calculée dans `today/homeDashboard.ts` et `progress/` (jamais
  culpabilisants, un repos vaut une séance). Une seule série partout
  (`streakSummary`, lib/progress.ts). Tout badge obtenu est fêté
  (`MilestoneWatcher`), pas seulement après une séance. Effet « goal
  gradient » (1.4.0) : rosette en paliers (le défi du mois est retiré le
  2026-12-04), badges à paliers rapprochés et premiers paliers faciles,
  prochain badge sur la fiche du cheval avec ce qu'il reste, et l'objectif suivant annoncé
  juste après chaque badge. La progression de départ est toujours réelle
  (jamais de faux tampons) ; un palier atteint reste acquis.
  Rosette de la saison — dite « flot » à l'écran en français (mot des
  cavaliers, décision du 2026-12-08 ; « rosette » en anglais et dans le
  code, identifiants `rosette-*` inchangés) (1.4.0, `progress/seasonRosette.ts`, `RosetteCard`
  en tête de la fiche du cheval, dessinée en SVG) : saison = trimestre
  civil, un ruban par semaine active (mêmes règles que la série), rayé des
  catégories de la semaine ; bronze 4, argent 8, or 12 ; vitrine des saisons
  passées ; calculée des données synchronisées (jamais locale), aucun trou
  pour une semaine vide. Badges « Rosette de bronze/d'argent/d'or » sur la
  meilleure saison.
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
- API `Animated` native avec `useNativeDriver: true` (pas de reanimated dans
  les composants partagés : plante dans Expo Go). Durées 200–400 ms,
  `Easing.out`. Toujours respecter `prefersReducedMotion()`.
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
- Tests A/B d'interface : déclarer l'expérience dans `EXPERIMENTS`
  (`lib/experiments.ts`), lire `variant("clé")` dans le composant, livrer
  `enabled: false` puis allumer. Le témoin est toujours la première variante
  et reproduit le comportement actuel.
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
