# Audit Horsetrack — 1er décembre 2026 (phase 1, lecture seule)

Branche `refonte/indigo-lin` (HEAD `3f25124`, dont 3 correctifs du 01/12 sur la connexion), build TestFlight 49 (= commit 15c1c5f, **sans** ces 3 correctifs).

## Avancement (01/12, après validation « tout en 1.4.0 »)

| Lot | État | Commits |
|---|---|---|
| 1 — connexion, conformité | **fait** : C-01 (pile racine remise à zéro, avec repli vérifié), C-02, C-03, C-04, C-07 ; **cause réelle trouvée** : clavier ouvert, la barre du bas (Apple, inscription) recouvrait le champ mot de passe, d'où « je dois mettre le mail d'abord » | ca4815b, 62dd582 |
| Cheval vivant | **allumé en 1.4.0** (carte, widget, bravos, souvenirs) | b7c1bf1 |
| 5 — mesure | **fait** : C-18, C-19 | f183c9c |
| 2 — design | **fait** : C-11 (IconChip), C-12 (128 icônes, plafond 161 → 21), C-14 (VoiceOver), C-08 | db5fd47, f183c9c |
| 3 — parcours | **fait** : C-16 (5e besoin), C-17 (écran « la robe »), concours en première action ; **reste** C-13 (Wrapped) | 75daac7 |
| 4 — rétention | **reste** : Live Activity, résumé du dimanche visible | |

Non vérifié à l'écran faute de compte connecté sur simulateur : retour après une vraie connexion (C-01), feuilles de formulaire après les événements de mesure, écrans touchés par les pastilles et icônes (Profil, Planning, Accueil). Vérifié : connexion (simulateur vierge), onboarding complet jusqu'au compte, en clair et en sombre.

## 0. Lecture du prompt : l'app n'est pas en SwiftUI

Le prompt d'audit vise SwiftUI ; l'app iPhone est en **React Native (Expo 57, expo-router, NativeWind)**. Seul le widget est en Swift (`apps/mobile/targets/horsetrack-widget`). Chaque contrôle a été traduit :

| Prompt (SwiftUI) | Contrôle fait dans l'app |
|---|---|
| `Color.ht…`, `Color(red:)`, hex | jetons Tailwind (`bg-surface`, `text-link`, `cat-*`) ; hex et `text-red-500` interdits par `src/theme/designRules.test.ts` |
| `Font.ht…`, `.system(size:)` | `tailwind.config.js` (échelle 11…34), `text-[Npx]` et `text-xs/sm/base/lg/2xl` interdits par test ; `fontSize:` en style |
| Dynamic Type | `allowFontScaling` (actif par défaut en RN), `maxFontSizeMultiplier` |
| `HTCard`, `HTIconChip`… | `rounded-card`, `PressableCard`, `IconChip`, `PrimaryButton`, `AccentTitle`, `SelectableRow` |
| `!`, `try!`, `fatalError` | `JSON.parse` sans `try`, accès `[0]` non gardés, erreurs non rattrapées |
| `[weak self]`, tâches non annulées | `setInterval` / `addEventListener` sans nettoyage |
| `PrivacyInfo.xcprivacy` | `ios.privacyManifests` de `app.json` (absent : cf. C-07) |

Vérifié en plus sur un **simulateur vierge** (iPhone 17, trousseau vide, même app de développement), sans toucher au compte démo.

---

## 1. Résumé en 10 lignes

1. Base saine : 140 fichiers de tests (1 107 tests verts), `tsc` propre, 1 erreur eslint, design très « tokenisé » (221 `rounded-card`, 0 couleur en dur hors exceptions listées et testées).
2. **Le build 49 n'est pas ce que tu vois sur le simulateur** : cheval vivant, souvenirs et bravos sont éteints en production (`LIVING_HORSE_ENABLED = false`, `src/lib/features.ts:18`, voulu pour la 1.5.0). La carte bleu nuit de l'Accueil n'apparaît donc pas sur TestFlight.
3. Connexion : sur simulateur vierge, taper le mot de passe **avant** l'e-mail fonctionne (champ rempli, 8 caractères) et le message d'erreur s'affiche. Non reproduit : « je dois mettre le mail d'abord ». Trouvé à la place : clavier ouvert, la barre du bas **cache « Mot de passe oublié ? »** (C-02).
4. Le correctif « retour après connexion » du 01/12 n'est **que partiel** (C-01) : le geste retour est bloqué, mais la pile n'est pas vidée.
5. Les « mémojis » vus à l'onboarding sont très probablement la **fenêtre d'iOS « Type français et anglais »** (deux mémojis qui discutent), qui s'affiche au premier clavier : ce n'est pas l'app (Q-1).
6. Risques : C-01 pile de navigation, C-02 lien masqué, C-07 manifeste de confidentialité non déclaré, C-03 bouton « Se connecter » grisé sans explication, C-10 clé RevenueCat Android de test.
7. Gains : écran « la robe » à l'onboarding (maquette, prépare le cheval vivant), événements `create_started/completed/abandoned`, `search_used`, Live Activity de la séance GPS, résumé du dimanche plus visible.
8. Conformité design ≈ 85 % des écrans (§ 3) : restent les pastilles d'icônes recopiées à la main (26 endroits), 161 tailles d'icônes hors échelle (plafond testé), Wrapped non restylé.
9. Conformité App Store : paywall, restauration, EULA / confidentialité, suppression de compte, Apple Sign-In : **en place** (contrôlés au 30/11 et relus) ; seul C-07 reste à vérifier.
10. Rien n'a été modifié pendant cet audit, à part ce fichier.

---

## 2. Tableau des constats

Gravité : **P0** plante ou rejet App Store · **P1** gênant · **P2** amélioration · **P3** détail. Effort : S < ½ j, M ≤ 2 j, L > 2 j.

| ID | Cat. | Grav. | Fichier:ligne | Constat | Correction proposée | Effort |
|---|---|---|---|---|---|---|
| C-01 | bug | P1 | `apps/mobile/src/lib/enterApp.ts:9`, `app/_layout.tsx:241` | `router.dismissAll()` agit sur la pile la plus proche : depuis `(auth)/login`, c'est la pile `(auth)` (1 écran), donc rien n'est retiré. L'accueil de l'onboarding reste sous les onglets ; seul `gestureEnabled: false` empêche d'y revenir. Non vérifié sur iPhone. | Réinitialiser la pile **racine** (`CommonActions.reset` sur le navigateur racine, ou `router.dismissTo` + `replace` depuis la racine) ; tester connexion → retour. | S |
| C-02 | bug / parcours | P1 | `app/(auth)/login.tsx:441-448` et `:453` | Clavier ouvert : le lien « Mot de passe oublié ? » (fin du `ScrollView`) passe sous la barre fixe « Se connecter » (mesuré : lien y 355-381, bouton y 351-405). Au moment où on se trompe de mot de passe, le lien est caché. | Mettre le lien dans la barre du bas sous le bouton, ou l'afficher dans le message d'erreur (bouton « Réinitialiser »). | S |
| C-03 | parcours | P1 | `app/(auth)/login.tsx:456` ; `app/(onboarding)/account.tsx:498` | Bouton grisé sans dire pourquoi (`disabled={loading \|\| !email.trim() \|\| !password}`). C'est la règle « bouton jamais grisé sans explication » du prompt, et la piste la plus probable de « ça ne fonctionne pas ». | Bouton toujours actif ; au toucher, message sous le champ manquant (« Ajoute ton mot de passe »). | S |
| C-04 | parcours | P2 | `app/(auth)/login.tsx:410` | `textContentType="emailAddress"` au lieu de `"username"` : le trousseau iOS associe moins bien identifiant et mot de passe (remplissage automatique). **Hypothèse, non reproduite.** | Passer à `username` + `autoComplete="username"`. | S |
| C-05 | parcours | P2 | `app/(auth)/login.tsx` (erreur identifiants) | Supabase ne dit jamais si c'est l'e-mail ou le mot de passe (protection voulue). Message amélioré le 01/12, non livré (build 49 antérieur). | Garder ; ajouter le bouton « Réinitialiser » (cf. C-02). | S |
| C-06 | bug | P2 | `src/rides/safety.ts:260`, `src/lib/analytics.ts:359` | 2 `setInterval` jamais arrêtés. Lancés une seule fois au démarrage (gardés par `started`) : pas de fuite, mais le premier réévalue la sécurité toutes les 20 s même sans séance. | Démarrer / arrêter l'intervalle avec la séance. | S |
| C-07 | conformité | P1 (à vérifier) | `apps/mobile/app.json` (pas de `ios.privacyManifests`) | Aucun manifeste de confidentialité déclaré par l'app. Les modules Expo apportent le leur, mais les API « à raison requise » de l'app (UserDefaults via SecureStore, dates de fichiers) ne sont pas déclarées. **Non vérifié** : regarder si Apple a envoyé un e-mail ITMS-91053 pour le build 49. | Ajouter `ios.privacyManifests` (NSPrivacyAccessedAPITypes + types de données collectées : e-mail, position, identifiants analytiques). | S |
| C-08 | bug | P3 | `src/horses/components/HorseHub.tsx:383` | Seule erreur eslint (`react-hooks/purity`, `Date.now()`). Dans un gestionnaire d'appui, pas pendant le rendu : faux positif probable. | Sortir l'appel dans une fonction nommée, ou ignorer la règle sur la ligne avec un commentaire. | S |
| C-09 | perf | P3 | `app/_layout.tsx:124`, `app/(tabs)/profile.tsx:653` | `console.log` : tous deux derrière `__DEV__`. **Conforme**, cité pour mémoire. | — | — |
| C-10 | conformité | P2 | `apps/mobile/eas.json` (profil `production`) | `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` vaut une clé `test_…` : un build Android de production achèterait sur le magasin de test. Pas de sortie Android prévue. | Clé `goog_…` le jour d'une version Android. | S |
| C-11 | design | P2 | 26 endroits, ex. `app/(tabs)/profile.tsx:110,158,849,986`, `app/search.tsx:192`, `src/today/components/TodaySection.tsx:108,152,168` | Pastille d'icône recopiée à la main (`h-10 w-10 … rounded-2xl bg-highlight`) au lieu du composant `IconChip` : tailles 36/40/44 et fonds différents d'un écran à l'autre. | Remplacer par `IconChip` (taille et couleur de catégorie). | M |
| C-12 | design | P2 | `designRules.test.ts:175` | 161 icônes hors échelle 16/20/24/28 (49 × 18, 42 × 22, 23 × 15…). Plafond testé, ne monte plus. | À ramener écran par écran (18 → 20, 22 → 24, 15 → 16). | M |
| C-13 | design | P2 | `app/wrapped.tsx` (7 `fontSize`, 10 `borderRadius` en dur), `src/rides/components/RideShareCard.tsx` | Écrans « image partagée » hors jetons : voulu (image identique pour tous) mais Wrapped n'a pas été restylé Indigo Lin. | Restylage de Wrapped (maquette « Wrapped 2026 »). | M |
| C-14 | a11y | P2 | `src/components/DatePickerField.tsx`, `TimePickerField.tsx` (5 touchables, 0 rôle), `src/agenda/components/ExpenseCard.tsx` (6 / 0), `DocumentForm.tsx` (3 / 0) | Zones touchables sans `accessibilityRole` ni libellé : VoiceOver lit « bouton » sans contexte, ou rien. | Ajouter rôle et libellé (« Date : 3 décembre, modifier »). | S |
| C-15 | a11y | P3 | 4 occurrences de `maxFontSizeMultiplier` | Dynamic Type actif partout (AppText ne le bloque pas) ; non testé aux plus grandes tailles sur les cartes de l'Accueil. **Non vérifié.** | Passe sur simulateur en taille « AX3 ». | S |
| C-16 | parcours | P2 | `app/(onboarding)/needs.tsx`, `src/onboarding/options.ts:99-102` | Maquette « personnalisation » : 5 choix dont « Partager avec mon équipe » ; l'app en a 4. | Ajouter le 5e choix (oriente vers l'invitation après l'onboarding). | S |
| C-17 | parcours | P2 | maquette « Onboarding · la robe » (absente) | La maquette demande la robe du cheval (« on s'en sert pour dessiner ton cheval »). L'app la demande seulement dans la fiche. Lié au cheval vivant, reporté en 1.5.0 (décision du 30/11). | Cf. Q-1. | M |
| C-18 | mesure | P2 | `app/search.tsx` (aucun `track`) | La recherche n'envoie aucun événement. | `search_used` (longueur de la requête, nombre de résultats, résultat ouvert). | S |
| C-19 | mesure | P2 | formulaires en feuille (`FormSheet`) | Pas d'événement d'ouverture ni d'abandon par formulaire : impossible de mesurer l'abandon par type. | `create_started` / `create_completed` / `create_abandoned` avec `type` (séance, rdv, concours, soin, dépense, journal, tâche). | S |
| C-20 | état | P3 | `app/horse/[id]/poids.tsx`, `alimentation.tsx`, `identite.tsx`, `demi-pension.tsx` | Pas d'état vide ni de squelette repérés par recherche (formulaires remplis par défaut). **Non vérifié à l'écran.** | Contrôle visuel ; état vide avec bouton si liste. | S |

Contrôles **sans constat** : notifications (chaque rappel a son identifiant, annulé à la suppression et à la fusion distante : `src/agenda/store.tsx:751`, `remoteMergeEffects.ts:39`), séance GPS en arrière-plan (`src/rides/recorder.ts:111-143`, permission « toujours » déclarée), file hors ligne (`src/lib/syncQueue.ts`, testée), `JSON.parse` (tous dans `safeJsonParse` ou un `try`), écouteurs `AppState` (tous retirés, sauf les singletons de module), clés dans le code (seulement des clés publiques), restauration / EULA / confidentialité sur paywall ET Profil, suppression de compte (`src/lib/account.ts`), Apple Sign-In proposé avec Google.

---

## 3. Conformité design (maquettes)

| Maquette · écran | État | Écarts |
|---|---|---|
| Tous écrans · Accueil | fait | carte cheval vivant éteinte en prod (voulu) |
| Planning | fait | — |
| Concours & check-list | fait | — |
| Journal | fait | — |
| À faire | fait | — |
| Fiche du cheval | fait | — |
| Santé & soins | fait | feuille non vue à l'écran |
| Budget | fait | feuille non vue à l'écran |
| Séance en direct (GPS) | partiel | restylée (couleurs, chiffres), mécanique inchangée (voulu) |
| Coach IA | partiel | pastilles d'icônes maison (C-11) |
| Équipe & rôles | partiel | idem |
| Profil & réglages | fait | 7 pastilles maison (C-11) |
| Niveau & badges | partiel | pas de niveaux (refusé le 30/11) ; badges oui |
| Garde-robe | absent | dépend du cheval vivant (1.5.0) |
| Wrapped 2026 | partiel | non restylé (C-13) |
| Onboarding · personnalisation | partiel | 4 choix sur 5 (C-16) |
| Onboarding · la robe | absent | C-17, Q-1 |
| Paywall Premium | fait | conformité 3.1.2 contrôlée |
| Création (menu +, 8 formulaires) | fait | Tâche hors feuille (écran À faire) |
| Parcours complet : carnet de vie, défi | fait | — |
| Parcours complet : classement | absent | refusé (social et serveur) |
| Parcours complet : notifications, données, aide, compte | fait | — |
| Parcours complet : recherche, états vides, hors ligne, widget | partiel | recherche sans mesure (C-18) ; bandeau hors ligne non vérifié |

≈ **85 %** des écrans conformes ou volontairement différents.

---

## 4. Parcours (1D)

Comptés dans le code (touchers minimaux, sans saisie) ; l'onboarding complet n'a **pas** été rejoué sur le simulateur vierge (il faudrait créer un vrai compte).

| Parcours | Étapes | Touchers | Frictions |
|---|---|---|---|
| 1. Premier lancement → premier soin planifié | accueil, discipline, cheval, besoins, première action, résultat, compte, paywall (8 écrans) | ≈ 12 + saisies | compte **après** la valeur (bien) ; le soin est pré-rempli à la première action ; bouton grisé du compte (C-03) |
| 2a. Séance en direct | + → Séance en direct → Démarrer | 3 | — |
| 2b. Séance manuelle | + → Séance → Enregistrer | 3 | titre et date pré-remplis |
| 3. Rendez-vous / concours / dépense / journal | + → type → Enregistrer | 3 | raccourcis de date ; Tâche ouvre l'écran À faire (4 touchers) |
| 4. Inviter dans l'équipe | Chevaux → fiche → Équipe → Inviter → partager | 5 | — |
| 5. Passer Premium | déclencheur → paywall → formule → payer | 3 | 10 déclencheurs (`openPaywall`) |
| 6. Rechercher | Accueil → loupe → texte | 2 | aucune mesure (C-18) |
| 7. Retour après 3 j / 2 sem. / 2 mois | notification J+4 et J+11, puis rien | — | **rien après J+11** (voulu : pas de relance) ; e-mail « retour » 14 à 60 j côté serveur, éteint tant que `LIFECYCLE_EMAILS_ENABLED` ≠ "true" |

Ce qu'un nouvel utilisateur ne comprend pas sans explication (non vérifié avec des utilisateurs) : « fer porte-bonheur », « Bien-être du jour » (calculé comment ?), le glossaire existe (`src/glossary`) mais n'est pas proposé sur ces deux termes.

---

## 5. Rétention, activation, monétisation (1E)

| Piste | Existe ? | Manque | Impact | Effort |
|---|---|---|---|---|
| Premier ajout guidé | oui (première action à l'onboarding) | — | — | — |
| Liste « pour bien démarrer » | oui (`first_steps_*`) | — | — | — |
| Série qui compte le repos, jours gelés | oui (fer porte-bonheur) | — | — | — |
| Défi du mois | oui (01/12) | — | — | — |
| Résumé du dimanche | oui (`scheduleWeeklySummary`, 19 h) | non annoncé à l'écran | moyen | S |
| Rappels de soin avant la date, récurrence (ferrure 6 sem.) | oui | — | — | — |
| Widgets (accueil + écran verrouillé) | oui (5 tailles) | — | — | — |
| **Live Activity de la séance GPS** | non | chrono et distance sur l'écran verrouillé / Dynamic Island | fort (séance gratuite = usage quotidien) | L (Swift) |
| App Intents / Siri / Raccourcis | non | « Démarrer une séance » | faible | M |
| Apple Watch | non | — | moyen | L |
| Partage : Wrapped, carte de séance, parrainage | oui | carte de cavalière (maquette bonus) | faible | M |
| Classement d'écurie | non | refusé | — | — |
| Coach IA proactif | partiel (conseils du jour) | — | — | — |
| Paywall après le premier ajout, essai, rappel fin d'essai, offre de retour, promo | oui | — | — | — |
| A/B test paywall | oui (`paywall_layout` 50/50) | test d'onboarding | moyen | S |
| Avis App Store | oui (après 3 moments positifs) | — | — | — |

## 6. Plan de mesure

Ne jamais renommer un événement existant (CLAUDE.md) : on fait correspondre.

| Demandé | Existant | À faire |
|---|---|---|
| `app_open` | `app_opened` (`src/lib/analytics.ts:357,361`) | — |
| `onboarding_step_viewed`, `onboarding_completed` | oui | — |
| `first_horse_created` | `horse_added` | propriété `first: true` |
| `first_care_added` | `reminder_created`, `onboarding_first_action_created` | propriété `first: true` |
| `create_started / completed / abandoned` | `session_created`, `todo_created`, `fee_added`… (seulement la réussite) | **nouveaux**, propriété `type` (C-19) |
| `notification_permission_result` | oui | — |
| `paywall_viewed` | oui | — |
| `trial_started / converted / cancelled` | côté serveur (`apps/api/src/lib/analytics.ts:85-89`) | — |
| `purchase_restored` | `restore_completed` | — |
| `badge_unlocked` | `milestone_unlocked` | — |
| `share_tapped` | `ride_shared`, `wrapped_shared`, `milestone_shared`… | — |
| `invite_sent` | `share_invite_sent`, `team_invite_sent` | — |
| `search_used` | absent | **nouveau** (C-18) |
| `session_gps_started / completed` | `ride_started`, `ride_saved` | — |

KPI (PostHog) : activation J0 = `onboarding_completed` + 1 création le jour même ; rétention J1/J7/J30 sur `app_opened` ; conversion essai → payant = `trial_converted` / `trial_started` ; abandon par formulaire = `create_abandoned` / `create_started` par `type`.

---

## 7. Feuille de route

- **Lot 1 — avant le prochain build** : C-01 (pile racine), C-02 (lien masqué), C-03 (bouton jamais grisé sans explication), C-07 (manifeste de confidentialité, après vérification de l'e-mail d'Apple). Puis build TestFlight 50.
- **Lot 2 — fondations design** : C-11 (IconChip partout), C-12 (tailles d'icônes), C-14 (VoiceOver), C-04.
- **Lot 3 — parcours** : C-16 (5e besoin), C-17 si validé, Wrapped (C-13).
- **Lot 4 — rétention** : résumé du dimanche visible, Live Activity (à décider).
- **Lot 5 — mesure** : C-18, C-19, propriétés `first`.

## 8. Questions pour toi

1. **« Mémojis »** : parlais-tu de la fenêtre iOS « Type français et anglais » avec deux mémojis (elle vient d'iOS, pas de l'app), ou de l'écran « la robe » de la maquette, qui dessine ton cheval ? Celui-ci dépend du cheval vivant, reporté à la 1.5.0 : on l'avance ?
2. **« Séances concours » à l'onboarding** : ajouter « Concours » parmi les premières actions (aujourd'hui : premier soin ou première séance) ?
3. **Connexion** : sur TestFlight, quand ça « ne fonctionne pas », vois-tu un message, un bouton grisé, ou rien ? Le build 49 n'a aucun des correctifs du 01/12.
4. Live Activity de la séance GPS : la construire pour la 1.4.0 (Swift, effort L) ou plus tard ?
5. Le cheval vivant reste éteint en 1.4.0 ? (Le simulateur l'affiche, TestFlight non.)
