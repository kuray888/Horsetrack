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

## Fonctionnalités à règles particulières (détail : docs/regles-fonctionnalites.md)

Chacune a des règles précises (gratuit / Premium, sécurité, mesures). **Avant de modifier l'une d'elles, lire sa section dans `docs/regles-fonctionnalites.md`** (même titre) :

- Coach de la semaine
- Plusieurs disciplines
- Terrain et matériel
- Séance guidée
- Live Activities et widgets
- Onboarding conversationnel (1.4.0)
- Conseil du jour
- Urgence
- « Comment va … aujourd'hui ? »
- Coach IA, sources
- Âge du cheval
- Gêne localisée
- Avant un concours
- Contacts de l'iPhone
- Exercices dessinés
- « Mon cheval s'arrête »
- Question → programme
- Programmes de plusieurs semaines
- Onglet Coach
- Visite d'accueil et bulles
- Coach IA, questions
- « La semaine de {cheval} »
- Audit du 2026-12-12 (règles apprises)
- Un seul système de progression
- Scan IA d'un document
- « À faire »
- Évolution en photos
- Changer d'adresse e-mail

Règles qui valent partout : le gratuit reste gratuit (voir Formules) ; jamais de diagnostic ni de traitement vétérinaire, seulement « appeler le vétérinaire » ; un verrou d'affichage seulement quand la section le dit ; textes via `t()` ; chaque nouvelle fonction envoie un événement d'usage.

## Relances (Premium, retour, avis) — une seule politique (table : docs/regles-fonctionnalites.md)

**Ne jamais ajouter une relance (notification, carte, e-mail) sans la placer dans le tableau « Relances » de `docs/regles-fonctionnalites.md`, avec ses plafonds, et le mettre à jour dans le même commit.** Règles communes : seulement si les notifications sont déjà autorisées, jamais de reproche ni de pourcentage, une logique pure testée par relance. Relances existantes : Paywall contextuel  ; Carte rappels ; Relance Premium périodique ; Passage à l'annuel  ; Offre de retour ; Fin d'essai  ; Carte « Ton mois Premium » ; Retour d'inactivité ; « Presque au palier » ; Dimanche 19 h « Ta semaine avec … » ; Rappels de couverture ; Séance guidée en arrière-plan sans la voix ; Check-list d'un concours ; Rappel du matin ; Bilan du mois ; Promo de l'offering ; Bilan de l'année ; Notification du Wrapped ; Verrous du gratuit resserré ; E-mails de cycle de vie ; Souvenirs « Il y a un an… » ; Bravo ; Planifier la prochaine ; Échec de paiement ; Avis App Store ; Parrainage ; Notifications du planning.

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
