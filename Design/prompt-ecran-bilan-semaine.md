# Prompt : écran « Ta semaine avec [cheval] » (bilan hebdomadaire)

À coller tel quel dans l'outil de maquette. Livrable attendu : un fichier HTML autonome, comme les maquettes précédentes (`horsetrack-creation-refonte.html`, `horsetrack-parcours-complet.html`).

---

Tu es product designer senior iOS. Dessine l'écran **« Ta semaine avec Floy De Tus »** de l'app Horsetrack, une app iPhone de suivi du cheval (planning, séances avec GPS, soins, journal, budget, concours, équipe). Elle s'adresse à des cavalières et cavaliers adultes, propriétaires ou demi-pensionnaires.

## Pourquoi cet écran

Chaque dimanche à 19 h, l'app envoie une notification « Bilan de la semaine avec Floy De Tus ». Aujourd'hui, elle ouvre l'Accueil, sans vrai bilan. Cet écran est la récompense de la semaine, comme le résumé hebdomadaire de Strava ou de Whoop. Il doit donner envie de revenir la semaine suivante, **sans jamais culpabiliser**.

Points d'entrée :
1. la notification du dimanche 19 h ;
2. une carte « Ta semaine est prête » sur l'Accueil, du dimanche 18 h au lundi soir ;
3. un lien depuis l'écran Progression du cheval.

## Charte « Indigo Lin » (à respecter strictement)

**Esprit** : chaleureux, premium, un peu ludique, jamais enfantin. Côté « sellerie et carnet » : fond lin, typo à empattements. Tutoiement, ton bienveillant. Le cheval n'est jamais triste.

**Couleurs, mode clair**
- Fond de l'écran (lin) `#FAF6F2` ; cartes `#FFFFFF`, bordure 1 pt `#F0E4D8`.
- Action (une seule couleur d'action par écran) : indigo `#231B6B`, texte dessus `#FFFFFF`.
- Accent : terracotta `#D96B43` pour les icônes, les badges et le mot en italique des grands titres. Pour du texte en accent de petite taille, utiliser `#B4532F` (contraste AA).
- Texte `#2D3A3A` ; texte secondaire `#6F675F` (et non `#8A8178`, trop pâle) ; fond des jauges `#F3E9DF`.

**Couleurs, mode sombre « Écurie de nuit »**
- Fond `#161311`, cartes `#221D1A`, bordure `#352E29`, texte `#F3EDE6`, texte secondaire `#A89E93`.
- Action : pervenche `#A0A8FF`, texte dessus `#161311` ; accent `#EB8A62`. Jamais de noir pur, pas d'ombre en sombre.

**Couleurs de catégorie** (même sens partout ; en pastille ou en barre, jamais sous du texte blanc) :

| Catégorie | Clair | Sombre |
|---|---|---|
| Séance | `#5E9E6E` | `#74B985` |
| Soin | `#3D6FD1` | `#6E95EA` |
| Journal / photo | `#E3B341` | `#EDC45E` |
| Repos | `#A99BE0` | `#BBAEF0` |
| Planning | `#E58A4E` | `#F09D63` |

Une icône de catégorie se pose dans une pastille (carré arrondi de 14 pt) teintée à 15 % de la couleur, l'icône en couleur pleine.

**Carte « nuit » du cheval vivant** : fond bleu nuit fixe `#172D4F`, identique en clair et en sombre, avec le dessin du cheval (illustration 2D cartoon adulte, aplats doux, robe du cheval). C'est la seule carte « forte » autorisée sur cet écran.

**Typographie**
- Titres et chiffres clés : **Fraunces SemiBold** (chiffres tabulaires). Un seul mot ou groupe en *italique terracotta* par titre : « Ta semaine avec *Floy De Tus* ».
- Tout le reste : **DM Sans** (400, 500, 600, 700).
- Tailles autorisées uniquement : 11 · 13 · 15 · 17 · 20 · 24 · 28 · 34 pt. Un seul titre en 28 ou 34 par écran. Sur-titres de section en 11 pt, majuscules, interlettrage 1.

**Formes et grille**
- Marges d'écran 20 pt, espacements sur la grille 4/8 (4, 8, 12, 16, 24, 32). Pas de 6, 10 ou 14.
- Cartes : rayon 26 pt, padding 16 pt, ombre très douce indigo (y 10, flou 20, 8 %).
- Boutons : pilule (`rounded-full`), 54 pt pour le principal. Zones tactiles d'au moins 44 × 44 pt.
- Icônes : jeu Material Community Icons (ou Lucide en maquette), tailles 16, 20, 24 ou 28 pt uniquement.

**Interdits** : emoji décoratifs, dégradés violets, ombres lourdes, confettis, couleurs saturées partout, « tu n'as pas monté », chiffres en rouge, série « perdue », comparaison qui fait honte.

## Données disponibles (ne rien inventer d'autre)

Pour un cheval et la semaine du lundi au dimanche :
- **Séances faites** : type (dressage, CSO, balade, longe, travail à pied, endurance…), date, durée en minutes, intensité, et pour une séance en direct : distance, temps par allure (pas, trot, galop) et tracé GPS.
- **Jours de repos déclarés** : un repos compte autant qu'une séance.
- **Soins passés** : maréchal, vaccin, vermifuge, véto, ostéo, dentiste.
- **Souvenirs du journal** : texte, ressenti (5 visages), photo ou vidéo, météo du jour.
- **Série** : nombre de semaines d'affilée, fers porte-bonheur (un fer protège une semaine creuse, environ un par mois).
- **Défi du mois** : jours actifs sur 8 visés, avec l'état de chaque jour du mois.
- **Badges** débloqués cette semaine (10 séances, 10 heures, 4 semaines d'affilée, premier soin, photos…).
- **Prochain soin** prévu (type, date, dans combien de jours) et séances prévues la semaine suivante.
- **Humeur du cheval vivant** : rayonnant, content, calme ou « il t'attend » (jamais triste).
- **Bravos** reçus de l'équipe (cheval partagé seulement).
- **Dépenses de la semaine** : visibles seulement avec le droit « gérer les dépenses » ; le détail par catégorie est Premium.
- **Semaine précédente**, pour une comparaison douce (« 2 séances de plus »), jamais en rouge.

## Contenu de l'écran (proposition, à améliorer)

1. **En-tête** : retour, sur-titre « SEMAINE DU 24 AU 30 NOVEMBRE », titre « Ta semaine avec *Floy De Tus* ».
2. **Carte nuit du cheval vivant** : dessin dans sa robe et une phrase d'humeur positive (« 3 séances et un repos : Floy a été chouchouté »).
3. **Les 7 jours** : une rangée lundi → dimanche, chaque jour coloré par sa catégorie principale (séance, repos, soin, souvenir) ou neutre s'il ne s'est rien passé. Ne jamais marquer un jour vide comme un échec.
4. **Chiffres clés** (3 tuiles en Fraunces) : séances, temps passé à cheval, jours actifs. Une petite comparaison douce avec la semaine d'avant seulement si elle est positive ou neutre.
5. **Série et défi** : « 12 semaines d'affilée », le fer porte-bonheur s'il a servi (« Un fer a gardé ta série »), et l'avancement du défi du mois (anneau ou barre, « 5 jours sur 8 »).
6. **Moment de la semaine** : le souvenir avec photo le plus récent, ou la séance la plus longue (avec sa mini-carte de tracé si c'était une séance en direct).
7. **Badges de la semaine** s'il y en a (médaillon, titre).
8. **La semaine prochaine** : prochain soin (« Maréchal dans 4 jours ») et séances prévues, avec **un seul** bouton indigo « Planifier ma semaine ».
9. **Partager** : bouton secondaire « Partager ma semaine », qui génère une image story 9:16 aux couleurs de la marque (identique pour tout le monde, quel que soit le thème).

## États à dessiner (un écran par état)

1. Semaine riche : 4 séances dont une en direct, 1 repos, 1 soin, 2 souvenirs avec photo, un badge.
2. Semaine légère : 1 séance et 1 repos. Ton chaleureux : « Une semaine plus calme, c'est aussi du soin ».
3. Semaine vide : rien noté. Pas d'échec : « La semaine prochaine commence demain », avec la carte du cheval « il t'attend » et le bouton pour planifier.
4. Première semaine d'un nouveau compte (aucune comparaison possible).
5. Cheval partagé : bravos reçus de l'équipe, prénoms de qui a monté.
6. Compte gratuit : le détail des dépenses montré en aperçu verrouillé discret (cadenas et « Avec Premium »), **jamais** un paywall qui s'ouvre seul.
7. Plusieurs chevaux : sélecteur de cheval en haut (pastilles photo), un bilan par cheval.
8. Mode sombre de l'état 1.
9. L'image story 9:16 à partager.
10. La carte « Ta semaine est prête » telle qu'elle apparaît sur l'Accueil.

## Accessibilité

- Contraste AA partout (4,5:1 pour le texte courant).
- Chaque bloc a une phrase lisible par VoiceOver (« Lundi : séance de dressage, 45 minutes »).
- Animations courtes (200 à 400 ms) et désactivées avec « Réduire les animations ».
- Mise en page qui tient en Dynamic Type jusqu'à « Très grand ».

## Livrable

- Un seul fichier HTML autonome, Tailwind en CDN, polices Fraunces et DM Sans de Google Fonts, icônes Lucide.
- Chaque état dans un cadre d'iPhone 17 (393 × 852 pt), avec un titre au-dessus de chaque cadre.
- Un bouton pour basculer clair / sombre, et la touche D aussi.
- Des noms d'exemple réalistes : Floy De Tus (bai), Gin Tonic De Laume (alezan), Camille. Pas de faux avis ni de chiffres d'utilisateurs inventés.
- Sous chaque écran, une ou deux lignes qui expliquent les choix (hiérarchie, ce qui rend l'écran motivant sans culpabiliser).
