# Refonte « Indigo Lin » — plan et état

## État (30/11, branche `refonte/indigo-lin`)

Fait : fondations (palette par défaut, sombre « Écurie de nuit », Fraunces
pour les titres, DM Sans pour tout le texte via `components/AppText`,
cartes 26 pt à bordure fine, champs 16 pt, boutons pilule, pastilles
d'icônes en carré arrondi, couleurs de catégorie) ; Accueil comme la
maquette (en-tête, jauge « Bien-être du jour », série de la semaine, tuiles
prochain soin / dernière séance) ; Planning (bandeau de la semaine, barre et
pastille de catégorie, J-n et préparation des concours) ; onboarding
(progression en segments, sur-titre, nom en italique, options cochées) ;
paywall (formules, frise d'essai, « Premium » en italique ; conformité
inchangée) ; widget et image de partage en indigo.

Choix de l'utilisateur (30/11) : fidèle à la maquette, DM Sans partout,
jauge construite, onglets actuels gardés, pas de monnaie ni de niveaux
(série et fer porte-bonheur existants).

Menu « + » refait d'après la maquette de création (grande carte « Séance en direct », « Enregistrer » en grille, « Planifier » en trois colonnes) ; libellés de champs en capitales, boutons Annuler en pilule dans tous les formulaires.

Restent à voir sur un iPhone : paywall et onboarding (le compte du
simulateur est Premium et déjà inscrit), gestes de glisser.

---

# Étape 0 : inventaire et plan

Référence : `Design/` (DESIGN.md, maquettes HTML, HorsetrackDesignSystem.swift).
Rien n'est codé tant que ce plan n'est pas validé.

## 1. Adaptation nécessaire : l'app n'est pas en SwiftUI

L'app est en **React Native (Expo, NativeWind)**. `HorsetrackDesignSystem.swift`
ne peut servir tel quel **que pour le widget** (`apps/mobile/targets/horsetrack-widget`,
seul code Swift). Pour l'app, la charte se traduit dans ce qui existe déjà :

| Charte (Swift) | Équivalent dans l'app |
|---|---|
| `Color.ht…` clair/sombre | nouvelle palette `indigo-lin` dans `src/theme/palettes.ts` (variables CSS, clair + sombre) ; `tokens.cjs` |
| Couleurs de catégorie (séance, soin, journal, repos, planning) | nouveaux jetons `cat-*` (clair + sombre) |
| `Font.ht…` | `fontFamily` + `fontSize` de `tailwind.config.js` ; Dynamic Type déjà géré par RN (`allowFontScaling`) |
| `HTCard` | `PressableCard` + classe `rounded-card` (268 usages : un seul jeton à changer) |
| `HTPrimaryButtonStyle` | `PrimaryButton` (pilule 54 pt) |
| `HTIconChip` | nouveau composant `IconChip` (`chipIcon.ts` existe déjà) |
| `HTSectionHeader` | `SectionHeader` existant |
| `HTAccentTitle` | `ScreenTitle` + mot en italique terracotta |
| `HTGaugeBar` | rien n'existe (cf. § 4) |
| `HTSelectableRow` | choix de l'onboarding et des formules du paywall |

Bonne nouvelle : le code est déjà très « tokenisé ». Seuls 4 fichiers .tsx
contiennent un hexadécimal, 16 un `fontSize:` en dur ; couleurs et rayons
passent par le thème. **Le lot Fondations change donc à lui seul ~70 % de
l'apparence**, les lots suivants ajustent écran par écran.

## 2. Conflits avec les règles actuelles (CLAUDE.md, tests)

1. **Polices** : Bricolage Grotesque (titres) + police système (texte) →
   Fraunces + DM Sans. Deux nouvelles dépendances (`@expo-google-fonts/fraunces`,
   `@expo-google-fonts/dm-sans`), à valider. Le corps de texte en DM Sans
   alourdit le bundle (~4 fichiers) et touche tous les écrans.
2. **Échelle typo** : la règle actuelle est 11/13/15/17/20/28/34 (testée par
   `designRules.test.ts`) ; la charte dit 11/12/14/15/20/25/30 (+ 26 pour les
   chiffres). Il faut changer la règle, le test et CLAUDE.md.
3. **Grille** : padding de carte 14 pt (`p-3.5`), interdit par la grille 4/8.
   Proposition : 16 pt (`p-4`), visuellement identique à 2 pt près.
4. **Contraste AA** (vérifié par `palettes.test.ts`, bloquant) :
   - texte secondaire `#8A8178` : 3,56:1 sur lin, 3,82:1 sur carte → **échoue**.
     Proposé : `#6F675F` (5,16 / 5,55).
   - terracotta `#D96B43` : 3,18:1 sur lin ; blanc sur terracotta 3,42:1 →
     les badges « 2 MOIS OFFERTS » en blanc 10 pt **échouent**. Proposé pour
     les badges : `#B4532F` (blanc dessus 4,98:1), la terracotta claire reste
     pour les icônes et grands titres en italique.
   - blanc sur vert séance 3,19:1, sur jaune journal 1,95:1 → pastilles en
     couleur pleine sans texte blanc dessus (le texte va à côté).
   - mode sombre A : tout passe (texte secondaire 7,0:1, bouton 7,7:1).
5. **« Pas de violet »** (ta consigne du 30/11) : l'indigo `#231B6B` est un
   bleu-violet très sombre, ça va. Mais en sombre, le pervenche `#A39BFF` et
   le « repos » `#A99BE0` sont nettement violets. À confirmer.
6. **Cheval vivant** : la carte vient de passer en bleu nuit `#172D4F` avec
   les dessins Higgsfield, dont le fond est incrusté dans l'image. La charte
   veut une scène sur dégradé clair indigo → terracotta avec une colline
   verte. Les deux ne sont pas compatibles sans régénérer ~150 images.
   Proposition : garder la carte nuit comme « carte forte » (même statut que
   concours, Wrapped et Premium dans la charte).
7. **6 palettes au choix** dans le Profil (Marine, Bordeaux, Pâturage,
   Ardoise, Coucher de soleil, Lavande) : la charte n'en prévoit qu'une.

## 3. Inventaire (onglets réels : Accueil, Chevaux, Planning, Journal, Profil)

- **Accueil** : `(tabs)/today.tsx`, `src/today` (4 composants), `LivingHorseCard`,
  `EngagementCards`, série et `StreakIcon`, aperçu À faire, `WeatherForecastStrip`,
  cartes d'aide, `ReferralNudgeCard`, bandeaux (Wrapped, échec de paiement),
  `QuickAddSheet` (+), `search.tsx`.
- **Chevaux et fiche** : `(tabs)/chevaux.tsx`, `horse/[id]` (HorseHub),
  `src/horses` (13), `HorseForm`, modales ajout et édition, `CoatField`,
  `BreedField`, `InjuryHistoryField`, `library.tsx`, `document-viewer.tsx`,
  `goal-modal.tsx`.
- **Planning** : `(tabs)/planning.tsx` (1 410 lignes), `planning-semaine.tsx`,
  `src/planning` (6), `src/agenda` (14 : rendez-vous, concours, check-lists,
  récurrence), `taches.tsx` et `ecurie.tsx` (Pro, éteints).
- **Journal et À faire** : `(tabs)/journal.tsx`, `a-faire.tsx`, `todo-modal.tsx`,
  `src/todos` (3), `comments.tsx`, `session-note-modal.tsx`.
- **Séance GPS** : `ride.tsx`, `ride-replay.tsx`, `ride-share.tsx`, `src/rides` (10).
- **Coach IA** : `coach.tsx`, `src/coach` (2).
- **Équipe** : `equipe.tsx`, `share-horse-modal.tsx`, `invites-modal.tsx`, `contacts.tsx`.
- **Profil** : `(tabs)/profile.tsx` (951 lignes), `language.tsx`,
  `change-password-modal.tsx`, `edit-rider-modal.tsx`, `referral.tsx`,
  `BiometricGate`, choix de la palette et de l'apparence.
- **Onboarding et connexion** : welcome, discipline, horse-basics, needs,
  first-action, result, account, paywall, pending-invites ; login,
  forgot-password, reset-password.
- **Paywall et Premium** : `PaywallView.tsx` (907 lignes), `paywall.tsx`,
  `promo-offer.tsx`, `premium-welcome.tsx`, `Locked`, carte du mois d'essai,
  offre de retour, `pro.tsx` (éteint).
- **Gamification** : `badge-unlocked.tsx`, `wrapped.tsx`, série, fer
  porte-bonheur, cheval vivant, widget (Swift).
- **Composants partagés** (~60) : `Screen`, `ScreenTitle`, `SectionHeader`,
  `PressableCard`, `IconButton`, champs (`Field`, `DropdownField`, pickers),
  `FormChips`, `Toast`, `Skeleton`, `SwipeableRow`, `ReorderableList`,
  `EmptyStateButton`, `ModalHeader`, `SubScreenHeader`, `BackButton`.

## 4. Ce que la maquette montre mais qui n'existe pas dans l'app

Règle d'or du prompt : on change l'apparence, pas le comportement. Je ne les
construis donc **pas** sans ton accord explicite :

- jauge « Bien-être du jour » en % ;
- monnaie « 340 fers » et niveaux « Complices · niv. 7 » ;
- onglets Coach et Équipe (les vrais onglets sont Chevaux et Profil) ;
- cloche de notifications avec pastille dans l'en-tête ;
- bouton + flottant au-dessus de la barre (aujourd'hui, le + est déjà partagé
  via `QuickAddSheet` : seule sa forme change) ;
- « Coffre-fort docs » sur le paywall (à reprendre seulement si c'est une
  vraie fonctionnalité Premium) ;
- badge « 2 mois offerts » : faisable, mais **calculé à partir des prix du
  store** (jamais écrit), et il deviendra faux en janvier si l'écart change.

Limite technique : la barre d'onglets est native iOS 26 (`NativeTabs`, effet
verre). On peut changer la couleur de l'onglet actif, pas le fond ni la
bordure de la maquette. Je recommande de garder la barre native.

## 5. Plan par lots (du plus visible au moins visible)

Tout derrière un interrupteur `REDESIGN_INDIGO_LIN` (éteint en production),
sur une branche `refonte/indigo-lin` partie de `feature/cheval-vivant`.
À chaque lot : tests, `tsc`, eslint, capture simulateur en clair et en sombre,
puis un commit.

0. **Fondations** : palette `indigo-lin` clair + sombre A, contrastes corrigés
   et testés ; polices ; jetons (rayon 26, catégories, pilule 54) ; mise à
   jour des règles de design et de leurs tests ; composants `IconChip`,
   `AccentTitle`, `SelectableRow` ; couleur de la barre d'onglets ; widget
   (Swift).
1. **Accueil**.
2. **Planning, séances, concours**.
3. **Chevaux et fiche du cheval**.
4. **Journal et À faire**.
5. **Séance GPS** (gros chiffres, forts contrastes).
6. **Coach IA**.
7. **Équipe et rôles**.
8. **Profil et réglages**.
9. **Onboarding et connexion**.
10. **Paywall et Premium** (contrôle 3.1.2 complet avant le commit).
11. **Gamification** (badges, Wrapped, série, widget).

## 6. Décisions à prendre avant de coder

1. Indigo Lin **remplace** les 6 palettes, ou devient la **palette par défaut**
   en gardant les autres au choix ?
2. Nouvelles polices Fraunces + DM Sans : d'accord pour les deux dépendances ?
3. Les corrections de contraste (§ 2.4) : OK ?
4. La carte du cheval vivant reste en bleu nuit (§ 2.6) ?
5. Mode sombre : option A « Écurie de nuit » ?
6. Version : livraison prévue en 1.4.0, en 1.5.0 avec le cheval vivant, ou
   plus tard ?
