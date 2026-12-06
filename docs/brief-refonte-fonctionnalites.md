# Horsetrack — inventaire complet des fonctionnalités (brief de refonte)

État au 30 novembre 2026 (version en ligne 1.3.0, 1.3.2 en revue, 1.4.0 et
1.5.0 en préparation). Chaque écran ci-dessous existe dans le code.

---

## 1. Le produit en une phrase

Horsetrack est l'application iPhone qui suit **toute la vie d'un cheval** :
séances, soins, santé, concours, budget, souvenirs, et l'équipe autour de lui
(demi-pension, coach, vétérinaire). Elle prévient avant chaque soin, compte
les séances et les kilomètres, et transforme le suivi en progression visible.

- **Pour qui** : cavaliers propriétaires (loisir et compétition), demi-
  pensionnaires, coachs. Surtout en France, en français (anglais disponible).
- **Promesse** : « Tout ton cheval, au même endroit, et jamais un soin oublié. »
- **Ton** : tutoiement, chaleureux, précis, jamais culpabilisant. Un cheval
  n'est jamais « triste » dans l'app. Pas d'accord de genre pour le cheval
  (« Ulysse est de bonne humeur », pas « content·e »).

## 2. Formules

| | Gratuit | Premium (Grand Prix) |
|---|---|---|
| Chevaux | 1 | Illimités |
| Séances, soins, journal, planning, À faire | Oui | Oui |
| Séance en direct GPS (tracé, relecture, carte, export) | Oui | Oui |
| Rappels avant les soins (notifications) | — | Oui |
| Équipe : invitations | 1 personne en lecture seule par cheval | Tous les rôles |
| Objectifs | 1 à la fois (comptes récents) | Illimités |
| Historique affiché | 90 jours (comptes récents) | Complet |
| Coach IA | 3 questions offertes | Illimité |
| Météo : meilleur créneau pour monter | — | Oui (les alertes restent gratuites) |
| Sécurité en balade (alerte à un proche) | — | Oui |
| Bilan du mois des sorties, rapport du mois PDF, export du budget (PDF, CSV) | Aperçu | Oui |
| Bilan de l'année (Wrapped) | Oui | + budget de l'année et comparaison avec l'année d'avant |

- Prix (gérés par l'App Store, jamais écrits dans l'app) : 3,99 €/mois,
  39,99 €/an, essai gratuit d'1 mois. 6,99 €/mois et 49,99 €/an pour les
  nouveaux abonnés à partir du 1/1/2027.
- Promo de Noël : 24,99 € la première année (code NOEL), bandeau sur le paywall.
- « Écurie Pro » (gestion d'écurie) : en pause, partie dans une autre app.

## 3. Navigation

**5 onglets** : Accueil · Chevaux · Planning · Journal · Profil.
Bouton **« + »** partagé (ajout rapide en 2 touchers : séance, soin,
souvenir, tâche, dépense…). **Recherche** globale depuis l'Accueil.
Barre d'onglets iOS 26 (verre), qui se replie en pastille au défilement.

## 4. Premier lancement (onboarding)

Objectif : comprendre la valeur en moins de 30 secondes.

1. **Bienvenue**
2. **Discipline** (un toucher, avance seul) : CSO, Hunter, Dressage, Concours
   complet, Western, Endurance, Attelage, Loisir/Balade, Éthologie
3. **Ton cheval** : nom et photo
4. **Tes besoins** (1.4.0) : soins, séances, concours, budget (plusieurs choix, « Passer »)
5. **Première action** : prochain soin OU prochaine séance (la permission de
   notification est demandée à ce moment-là, avec son contexte)
6. **« Voici le suivi de {cheval} »** (récompense, coche animée)
7. **Compte** : Se connecter avec Apple, Google, ou e-mail
8. **Paywall** (fermeture visible immédiatement, version gratuite toujours possible)

Cas particulier : une personne invitée voit d'abord l'invitation à accepter
(fiche du cheval partagé), sans créer de cheval.

## 5. Les écrans

### Accueil
- En-tête : bonjour + « Prêt pour une séance avec {cheval} ? », recherche, « + », photo du cheval
- Sélecteur de chevaux (photos rondes)
- **Aujourd'hui** : séances et soins du jour, ou « Rien de prévu » avec
  « Planifier une séance » et « Démarrer une séance en direct »
- **À surveiller** : alertes santé (« Maréchal-ferrant dans 9 jours »), alerte météo de la prochaine séance
- **Le cheval vivant** (1.5.0, voir § 6)
- **À faire** : les 3 premières tâches
- **Ton coach IA** : la séance suggérée du jour (type, durée, intensité, exercices)
- Une seule carte d'aide à la fois : activer les notifications, activer la météo, ou conseil du jour
- Cartes ponctuelles : bilan du mois, souvenir « Il y a un an », offre de
  retour, fin d'essai, parrainage, bandeau du bilan de l'année (décembre),
  bandeau d'échec de paiement
- Bilan de la semaine (séances faites / prévues, série)

### Chevaux
- Liste « Mes chevaux » et « Chevaux partagés avec moi » (photo, discipline, niveau, « Actif »)
- Ajouter un cheval

### Fiche du cheval (le hub)
- Bannière photo, nom, robe, âge, rôle si cheval partagé
- 4 tuiles : **Santé** (prochaine échéance), **Entraînement** (séances, heures),
  **Journal** (souvenirs), **Budget** (dépenses du mois)
- **Suivi** : Concours · Progression (régularité, temps de travail, poids) ·
  Poids · Alimentation (ration, foin, compléments) · Fil (commentaires et
  réactions de l'équipe) · Rapport du mois (PDF) · Bilan de l'année
- **Administratif** : Documents (factures, rapports, ordonnances : photo ou
  PDF) · Identité (SIRE, puce, assurance, écurie) · Contacts (véto,
  maréchal, ostéo, coach : un toucher pour appeler) · Demi-pension (jours de
  monte, participation aux frais) · Créneaux réguliers (qui monte, et quand)
- **Badges** (21, dont 3 secrets) avec barre « Prochain : 50 séances »
- **Activité récente**, historique complet
- Équipe : inviter, rôles, quitter un cheval partagé

### Planning
- Vue **Liste** ou **Mois**, filtres Tous / Séances / Soins / Concours, par cheval
- À venir, événements passés
- Planifier une séance : type, date, heure, durée, cheval(s), rappel
- **Types de séance** : Dressage, Plat, CSO, Barres au sol/cavaletti, Balade,
  Longe, Travail à pied, Paddock/liberté, Cross/complet, Endurance, TREC,
  Concours, Pansage/soins, **Repos** (journée complète)
- **Types de soin** : Vétérinaire, Ostéopathe, Masseur équin,
  Maréchal-ferrant, Dentiste équin, Vaccination, Vermifuge, Traitement, Autre
  (coût, professionnel, prochaine échéance, rappel)
- **Concours** : épreuves (nom, heure, discipline, hauteur), dossard,
  résultat, **check-list** (à cocher, à ranger au doigt) et check-list type
  appliquée à tous les concours à venir
- Séance cochée : « Dis-en un mot » (ressenti, note) et « Planifier la prochaine »
- Planning de la semaine : qui monte quoi, quand (équipe)

### Séance en direct (GPS)
- Chronomètre, distance, vitesse, allures (pas, trot, galop) en direct
- Tracé coloré par allure, relecture de la sortie, carte
- Bilan de fin, export GPX, carte de partage (image), lien public (consentement, supprimable)
- **Sécurité en balade** (Premium) : alerte à un proche en cas d'immobilité
- Bilan du mois des sorties

### Journal
- Souvenirs par cheval : photo ou vidéo, notes, **ressenti** (5 humeurs),
  météo du moment, type d'activité
- Bravo et commentaires de l'équipe sur un souvenir
- « Il y a un an… » : souvenirs remontés sur l'Accueil

### À faire
- Liste de tâches personnelle : pour aucun, un, plusieurs ou tous les chevaux
- Échéance, coche, glisser pour réordonner, balayer pour faire/supprimer
- Gratuit et illimité, jamais visible de l'équipe

### Coach IA
- Séance suggérée selon les séances, la santé et les concours
- Questions libres au coach (3 offertes en gratuit, accord explicite avant le premier envoi)
- **Bibliothèque d'exercices** (plus de 200, favoris)

### Équipe et partage
- Rôles : Demi-pension, Coach/enseignant, Cavalière/cavalier, Groom,
  Gérant·e, Vétérinaire, Maréchal-ferrant, Lecture seule
- Droits par rôle, invitations par e-mail, « Appliquer les droits de… »
- Fil du cheval : commentaires, réactions, **Bravo** sur une séance
- Série de l'équipe (« 5 semaines d'affilée avec toute son équipe »)

### Profil
- Carte Premium (statut, passage à l'annuel), restaurer mes achats
- Profil cavalier : niveau, discipline principale, fréquence, objectif
- **Mes objectifs** (par cheval)
- Apparence : 5 palettes (Marine, Bordeaux, Pâturage, Ardoise, Lavande) en clair et en sombre
- Langue (français, anglais), notifications, verrou Face ID
- Code promo, parrainage (code personnel)
- Exporter toutes mes données, Conditions d'utilisation, Politique de
  confidentialité, contacter le support, supprimer mon compte

### Autres écrans
- Paywall (2 mises en page en test A/B), écran de l'offre de Noël, bienvenue Premium
- Bilan de l'année (Wrapped) : story plein écran, partage écran par écran
- Badge débloqué en grand, avec partage
- Recherche globale, invitations reçues, document en plein écran

## 6. Gamification et rétention

- **Série hebdomadaire** : une semaine compte s'il y a une séance, un soin,
  un souvenir ou un repos. **Fer porte-bonheur** : sauve environ une semaine
  par mois (jamais de « série perdue »).
- **21 badges** : séances (1, 10, 50, 100), heures (10, 50, 100), 100 km,
  séries (4, 12, 52 semaines), 10 jours de repos, concours (1, 10), 5 soins,
  10 souvenirs, 30 photos, 1 an ensemble ; secrets : Noël à l'écurie, Même
  sous la pluie, Aux aurores.
- **Cheval vivant** (1.5.0) : le cheval de l'utilisateur, dessiné dans sa
  robe (12 robes : bai, bai brun, alezan, alezan crins lavés, noir, gris,
  gris pommelé, isabelle, palomino, pie, appaloosa, rouan), avec 4 humeurs
  (rayonne, de bonne humeur, profite du calme, t'attend) selon l'activité de
  la semaine. **Geste du jour** : Carotte, Pansage, Câlin. Carte bleu nuit
  sur l'Accueil, widget « Mon cheval » sur l'écran d'accueil de l'iPhone.
- **À venir (1.6.0)** : garde-robe du cheval (tapis, bonnets, couvertures,
  tenues de concours) achetée avec des fers dorés gagnés par les vrais soins ;
  niveaux de complicité ; décors (box, prairie, carrière, saisons).
- **Wrapped** : séances et heures, kilomètres, mois le plus actif, plus
  longue série, photo de l'année, soins et concours.
- Relances (toutes plafonnées) : rappels de soins, bilan du dimanche, bilan
  du mois, retour après inactivité, fin d'essai, demande d'avis, parrainage.

## 7. Technique utile au design

- iPhone d'abord (iOS 26), Android prévu. Fonctionne **hors ligne**, synchronisation automatique.
- Widget iOS « Mon cheval ». Notifications locales et push.
- Les prix viennent toujours de l'App Store (jamais en dur dans une maquette).
- Chaque liste a un état vide qui dit quoi faire, avec le bouton ; chaque chargement a un squelette.

## 8. Charte actuelle

- **Couleurs** : marine `#274C77` (principal), bleu `#6096BA`, ciel `#A3CEF1`,
  brume `#E7ECEF` (fond), blanc (cartes). Nouveau : nuit `#172D4F` (cheval vivant).
  États : succès `#2B744F`, attention `#935C1A`, danger `#AB4A38`. Contraste AA obligatoire.
- **Typo** : titres en **Bricolage Grotesque** (ExtraBold), texte en police
  système (SF Pro). Échelle 11 / 13 / 15 / 17 / 20 / 28 / 34.
- **Grille** 4/8 pt, cartes arrondies, ombres légères.
- **Illustrations** : style « néo-ludique » (cheval vectoriel, ombrage doux,
  fond bleu nuit, accents menthe, corail, moutarde).
- **Mouvement** : retour au toucher (légère compression), vibrations,
  apparitions en fondu, respect de « Réduire les animations ».
- **Interdits** : dégradés violets, emoji décoratifs, ombres lourdes, textes
  vagues, faux comptes à rebours, prix barrés, avis inventés, look « app
  pour enfants » (confettis partout, ballons, yeux en cœur).
- **Obligatoire sur le paywall** : nom et durée de chaque formule, prix,
  renouvellement automatique et où annuler, Restaurer mes achats, Conditions
  d'utilisation et Politique de confidentialité, croix visible immédiatement.
