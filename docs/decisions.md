# Décisions produit — historique

Archive des décisions datées retirées de CLAUDE.md le 2026-12-08 (nettoyage :
CLAUDE.md ne garde que les règles en vigueur). Texte d'origine, tel quel ;
ce qui contredit CLAUDE.md est périmé, CLAUDE.md fait foi.

## Formules et décisions (CLAUDE.md jusqu'au 2026-12-08)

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

## Relances retirées ou reformulées

- Bilan de l'année (Wrapped, `YearReviewBanner`, carte de la fiche du
  cheval) : du 1er décembre au 15 janvier seulement
  (`featuredReviewYear`), aucune notification. Les écrans Premium du
  Wrapped (budget, comparaison) ne sont qu'un aperçu verrouillé, jamais
  un paywall qui s'ouvre seul.

- Cheval vivant (éteint le 2026-12-02, pas assez abouti ; `LIVING_HORSE_ENABLED`) : carte de l'Accueil
  et widget « Mon cheval », humeur sans jamais de tristesse. Geste du jour
  (`horses/gestures.ts`) : un toucher, compte pour l'humeur seulement (ni
  série, ni badges, ni stats), aucune notification. Fer porte-bonheur : dit
  sur la carte quand il tient la série (`jokerHolding`), jamais de « série
  perdue ».

- Notifications du planning (`apps/api/src/lib/planningPush.ts`, Écurie Pro) :
  événementielles, pas des relances — séance attribuée, « a monté »,
  annulation, nouveau créneau ; une par événement et par personne, 60 par
  heure et par expéditeur, jamais envoyées à l'auteur. Les tâches d'écurie
  n'en envoient aucune.

## Design (passages historiques)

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

- API `Animated` native avec `useNativeDriver: true` (pas de reanimated dans
  les composants partagés : plante dans Expo Go). Durées 200–400 ms,
  `Easing.out`. Toujours respecter `prefersReducedMotion()`.

## Tests A/B (ancienne règle)

- Tests A/B d'interface : déclarer l'expérience dans `EXPERIMENTS`
  (`lib/experiments.ts`), lire `variant("clé")` dans le composant, livrer
  `enabled: false` puis allumer. Le témoin est toujours la première variante
  et reproduit le comportement actuel.

## Assouplissements du 2026-12-08

- Reanimated autorisé dans les composants partagés : l'app tourne en build de
  développement (`expo-dev-client`), plus sur Expo Go ; Reanimated 4 et
  worklets étaient déjà installés et utilisés (`SwipeableRow`).
- Tests A/B réservés aux écrans où le volume permet de conclure (environ 380
  nouveaux comptes par mois) ; ailleurs, mesure avant/après.
- « À faire » : un rappel par notification est permis (la règle « pas de
  rappel en 1.3.0 » était datée), à placer dans le tableau des relances.
- Retirés de CLAUDE.md : Écurie Pro détaillée (en pause, l'offre part dans
  une autre app), cheval vivant (éteint le 2026-12-02), historique des
  versions (« Mon année » Premium en 1.3.0, jauge retirée en 1.3.2, défi du
  mois retiré), contradiction sur la notification du Wrapped.
