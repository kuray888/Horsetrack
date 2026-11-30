# Horsetrack — Charte « Indigo Lin »

Ce fichier est la référence visuelle de l'app. Toute nouvelle vue, et toute vue existante refondue, doit le respecter.
Maquette de référence (ouvrir dans un navigateur) : `Design/reference-indigo-lin.html`.

## 1. Esprit

- Chaleureux, premium, un peu ludique, **jamais enfantin**.
- Tutoiement, ton bienveillant, jamais culpabilisant (« Moins d'admin, plus de cheval »).
- Le fond lin et la typo à empattements donnent le côté sellerie et carnet. L'indigo donne le sérieux et la confiance. La terracotta donne la chaleur.
- Une seule couleur d'action par écran : l'indigo.

## 2. Couleurs

Toutes les couleurs passent par les tokens de `HorsetrackDesignSystem.swift` (`Color.ht…`). **Aucun code hex en dur dans les vues.**

### Mode clair

| Token | Hex | Usage |
|---|---|---|
| `htBackground` | `#FAF6F2` | Fond de tous les écrans (lin) |
| `htSurface` | `#FFFFFF` | Cartes, feuilles, champs |
| `htBorder` | `#F0E4D8` | Bordure fine des cartes, séparateurs |
| `htPrimary` | `#231B6B` | Boutons principaux, onglet actif, bouton +, liens |
| `htOnPrimary` | `#FFFFFF` | Texte et icônes posés sur `htPrimary` |
| `htAccent` | `#D96B43` | Mots en italique dans les titres, badges, série, pastilles |
| `htText` | `#2D3A3A` | Texte principal |
| `htTextSecondary` | `#8A8178` | Sous-titres, métadonnées, légendes |
| `htTrack` | `#F3E9DF` | Fond des jauges, barres de progression, segments inactifs |

### Mode sombre

> Le mode sombre est encore à valider. Les valeurs ci-dessous correspondent à l'option A, « Écurie de nuit » (recommandée). Les options B et C se comparent dans `Design/dark-mode-options.html`. Si une autre option est choisie, il suffit de changer les valeurs dans `HorsetrackDesignSystem.swift`.

| Token | Hex |
|---|---|
| `htBackground` | `#161311` |
| `htSurface` | `#221D1A` |
| `htBorder` | `#352E29` |
| `htPrimary` | `#A39BFF` |
| `htOnPrimary` | `#161311` |
| `htAccent` | `#EB8A62` |
| `htText` | `#F3EDE6` |
| `htTextSecondary` | `#A89E93` |
| `htTrack` | `#2C2622` |

### Jauge « Bien-être du jour » et catégories

Ces couleurs servent aussi de couleur de catégorie partout dans l'app : planning, journal, filtres, pastilles de calendrier, icônes.

| Catégorie | Clair | Sombre |
|---|---|---|
| Séance (`htGaugeSession`) | `#5E9E6E` | `#74B985` |
| Soin (`htGaugeCare`) | `#3D6FD1` | `#6E95EA` |
| Journal / photo (`htGaugeJournal`) | `#E3B341` | `#EDC45E` |
| Repos (`htGaugeRest`) | `#A99BE0` | `#BBAEF0` |
| Planning (`htGaugePlanning`) | `#E58A4E` | `#F09D63` |

Une icône de catégorie se pose dans une pastille dont le fond est la couleur à 15 % d'opacité, avec l'icône en couleur pleine (`HTIconChip`).

### Règles

- L'indigo est réservé aux actions. Pas de grands aplats indigo, sauf pour les cartes « fortes » (concours, Wrapped, Premium) en dégradé indigo vers terracotta.
- La terracotta ne sert jamais pour du texte courant : son contraste est trop faible. Elle est réservée aux titres, badges et icônes.
- `htTextSecondary` sur fond lin est un peu juste pour l'accessibilité (contraste environ 3,6:1). On l'utilise pour les métadonnées en 13 pt minimum, jamais pour une information indispensable.
- Les couleurs de catégorie gardent toujours le même sens dans toute l'app.
- Rouge ou orange vif pour une alerte : jamais pour culpabiliser. Le cheval n'est jamais triste.

## 3. Typographie

- **Titres** : Fraunces (SemiBold 600). Les mots clés d'un titre peuvent passer en italique terracotta, par exemple « Bonsoir *Camille* » ou « Quelle est la robe de *Gatsby* ? ». Un seul mot ou groupe de mots en italique par titre.
- **Texte** : DM Sans (Regular 400, Medium 500, SemiBold 600, Bold 700).
- **Chiffres clés** (jours, minutes, euros, %) : Fraunces SemiBold, en chiffres tabulaires.
- Les polices sont sous licence OFL (Google Fonts). On les embarque dans l'app : fichiers .ttf dans le bundle, puis déclaration dans `Info.plist` (`UIAppFonts`). Si une police manque, on se rabat sur New York pour les titres et SF Pro pour le texte.
- **Dynamic Type obligatoire** : `Font.custom(_, size:, relativeTo:)`.

| Style | Police | Taille | Relatif à |
|---|---|---|---|
| `htLargeTitle` | Fraunces 600 | 30 | `.largeTitle` |
| `htTitle` | Fraunces 600 | 25 | `.title` |
| `htTitle2` | Fraunces 600 | 20 | `.title2` |
| `htHeadline` | DM Sans 700 | 15 | `.headline` |
| `htBody` | DM Sans 400 | 15 | `.body` |
| `htCallout` | DM Sans 500 | 14 | `.callout` |
| `htCaption` | DM Sans 500 | 12 | `.caption` |
| `htOverline` | DM Sans 700, majuscules, interlettrage 1 | 11 | `.caption2` |
| `htMetric` | Fraunces 600 | 26 | `.title` |

## 4. Grille, formes, ombres

- Marges d'écran : 16 pt. Espacement entre cartes : 12 pt. Padding interne des cartes : 14 pt.
- Échelle d'espacement : 4 · 8 · 12 · 16 · 20 · 24 · 32.
- Rayons : cartes 26 pt, pastilles 14 pt, **boutons en pilule (Capsule)**. Tous les arrondis sont `.continuous`.
- Cartes : fond `htSurface`, bordure 1 pt `htBorder`, ombre très douce en mode clair (indigo à 12 %, rayon 20, y 10). Pas d'ombre en mode sombre.
- Hauteur des boutons principaux : 54 pt. Zone tactile minimale : 44 × 44 pt.

## 5. Composants (dans `HorsetrackDesignSystem.swift`)

- `HTCard` : conteneur standard de toutes les cartes.
- `HTPrimaryButtonStyle` et `HTSecondaryButtonStyle` : boutons pilule.
- `HTIconChip` : icône de catégorie dans une pastille teintée.
- `HTSectionHeader` : en-tête de section en majuscules.
- `HTGaugeBar` : jauge segmentée aux 5 couleurs.
- `HTAccentTitle` : titre Fraunces avec un mot en italique terracotta.
- `HTSelectableRow` : option sélectionnable (onboarding, choix d'un plan).

Avant de créer un nouveau style local, on réutilise ou on étend ces composants.

## 6. Navigation

- Barre d'onglets (5 onglets) sur un fond `htSurface` translucide (matériau), séparé par une bordure supérieure `htBorder`. L'onglet actif est en `htPrimary`, les autres en `htTextSecondary`.
- Le bouton « + » partagé : un rond indigo de 56 pt, posé au-dessus de la barre d'onglets, avec une ombre indigo douce.
- La recherche se trouve dans l'en-tête de l'accueil, dans un bouton rond `htSurface`.

## 7. Illustration et animation

- Le cheval vivant : illustration 2D douce, aplats et légers dégradés, contours fins. L'anatomie est respectée : c'est mignon, jamais enfantin.
- Les scènes (accueil, garde-robe) se posent sur un léger dégradé indigo 9 % → terracotta 10 %, avec une colline en vert séance à 18 %.
- Les animations respectent « Réduire les animations ». VoiceOver décrit l'humeur du cheval et l'état de la jauge.

## 8. Paywall (obligatoire pour Apple)

Le paywall doit afficher :
- le nom de l'offre ;
- le prix et la période de chaque formule, **lus depuis StoreKit et jamais écrits en dur** ;
- la durée de l'essai et ce qui se passe à la fin, avec une frise rassurante (aujourd'hui → rappel → début de l'abonnement) ;
- la mention du renouvellement automatique et la façon d'annuler ;
- le bouton « Restaurer » ;
- les liens vers les conditions d'utilisation et la politique de confidentialité ;
- une croix de fermeture visible.

## 9. Interdits

- Le look « app pour enfants » : couleurs saturées partout, typo arrondie et grasse, mascotte criarde.
- Un cheval triste, malade ou culpabilisant. Des notifications ou des écrans qui font culpabiliser.
- Des hex ou des tailles de police en dur dans les vues.
- Plus d'une couleur d'action par écran.
- Du noir pur `#000000` comme fond en mode sombre.
