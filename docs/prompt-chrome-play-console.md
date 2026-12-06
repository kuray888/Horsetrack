# Prompt pour l'extension Chrome (Claude in Chrome) : configurer Horsetrack dans la Google Play Console

À coller tel quel dans l'extension, dans un onglet déjà connecté à la Play Console, sur le tableau de bord de l'app Horsetrack.

---

Tu es mon assistant pour configurer ma nouvelle app Android « Horsetrack : suivi du cheval » (package `com.horsetrack.app`) dans la Google Play Console. L'app est déjà créée. Travaille en autonomie, tâche par tâche, dans l'ordre. L'interface peut être en français ou en anglais : adapte-toi.

## Règles (à respecter strictement)
- **Tu n'envoies JAMAIS rien pour examen.** Pas de clic sur « Envoyer les modifications pour examen », « Envoyer pour examen », « Publier », « Déployer », « Lancer le déploiement » ni « Demander l'accès à la production ». Tu enregistres chaque formulaire (« Enregistrer »), puis tu t'arrêtes : c'est moi qui envoie.
- Ne crée aucune release et n'envoie aucun fichier .aab ou .apk.
- Ne touche à aucun paiement, profil de paiement, compte marchand, prix, abonnement, information fiscale, utilisateur, autorisation ou clé d'API.
- Ne saisis jamais de mot de passe. Si une connexion, une validation en deux étapes ou un CAPTCHA est demandé, arrête-toi et dis-le-moi.
- Si une question ne correspond pas à ce que je décris, ne devine pas : laisse-la sans réponse, note-la dans ton compte rendu et passe à la suite.
- Ne désactive pas la « protection automatique » de l'app.
- Après chaque tâche, relis la page et note « fait » ou « problème ».

Les tâches sont dans le tableau de bord, bloc « Configurer votre appli » (ou dans « Règles et programmes » > « Contenu de l'appli »).

## Tâche 1 : Règles de confidentialité
URL : `https://api-mu-tan-94.vercel.app/confidentialite`

## Tâche 2 : Accès aux applis
Choisis « Tout ou partie des fonctionnalités sont limitées » (connexion obligatoire). Crée une instruction nommée `Compte de démonstration`. **Ne remplis ni l'identifiant ni le mot de passe** : laisse ces deux champs vides, n'enregistre pas cette tâche et écris dans ton compte rendu « Accès aux applis : identifiants à saisir à la main ». Si le formulaire a un champ d'instructions, colle :
```
Connectez-vous avec l'e-mail et le mot de passe ci-dessus (écran « Se connecter » puis « E-mail »). Le compte contient deux chevaux avec des séances, des soins et des dépenses. L'abonnement Premium se teste depuis Profil > Premium ou en touchant une fonction marquée Premium.
```

## Tâche 3 : Annonces
« Non, mon appli ne contient pas d'annonces. »

## Tâche 4 : Classification du contenu
- Adresse e-mail : garde celle qui est proposée (celle de mon compte développeur). S'il n'y en a pas, arrête cette tâche et demande-la-moi.
- Catégorie : « Toutes les autres applis » (pas jeu, pas réseau social).
- Réponds **Non** à toutes les questions de violence, sexualité, langage grossier, substances, jeux d'argent, contenu effrayant.
- « Les utilisateurs peuvent-ils interagir ou échanger du contenu ? » : **Oui** (partage d'un cheval avec d'autres personnes, commentaires). « Partage la position avec d'autres utilisateurs ? » : **Non**. « Achats numériques ? » : **Oui**.
- Enregistre, puis valide le questionnaire pour obtenir la classification (ce n'est pas un envoi pour examen).

## Tâche 5 : Public cible et contenu
- Tranches d'âge : coche **13-15 ans, 16-17 ans et 18 ans et plus**. Ne coche **aucune** tranche de moins de 13 ans.
- « L'appli pourrait-elle attirer les enfants ? » : **Non**.

## Tâche 6 : Sécurité des données
- L'appli collecte ou partage des données : **Oui**. Toutes les données sont chiffrées en transit : **Oui**. Les utilisateurs peuvent demander la suppression : **Oui**. Méthodes de connexion : nom d'utilisateur (e-mail) et mot de passe, et autres (connexion Google).
- URL de suppression du compte : `https://api-mu-tan-94.vercel.app/suppression-compte`
- Données à déclarer : toutes **collectées**, **non partagées**, **traitement non éphémère**. Pour « obligatoire ou facultatif », mets « obligatoire » sauf mention « facultatif ».

| Catégorie | Type | Facultatif ? | Finalités |
|---|---|---|---|
| Informations personnelles | Adresse e-mail | non | Fonctionnalités de l'appli, Gestion du compte |
| Informations personnelles | Nom | facultatif | Fonctionnalités de l'appli |
| Informations personnelles | ID utilisateur | non | Fonctionnalités de l'appli, Gestion du compte, Données analytiques |
| Position | Position exacte | facultatif | Fonctionnalités de l'appli |
| Position | Position approximative | facultatif | Fonctionnalités de l'appli |
| Informations financières | Historique des achats | non | Fonctionnalités de l'appli, Gestion du compte |
| Photos et vidéos | Photos | facultatif | Fonctionnalités de l'appli |
| Fichiers et documents | Fichiers et documents | facultatif | Fonctionnalités de l'appli |
| Activité dans les applis | Interactions avec l'appli | non | Données analytiques |
| Activité dans les applis | Autre contenu généré par l'utilisateur | facultatif | Fonctionnalités de l'appli |
| Infos et performances de l'appli | Journaux de plantage | non | Données analytiques |
| Infos et performances de l'appli | Diagnostics | non | Données analytiques |
| Appareil ou autres ID | Appareil ou autres ID | non | Données analytiques |

Ne déclare rien d'autre (pas de santé de la personne, pas de contacts, pas de messages, pas d'audio, pas d'agenda). Enregistre, vérifie l'aperçu, puis enregistre à nouveau.

## Tâche 7 : Applis gouvernementales, Fonctionnalités financières, Santé
- Gouvernementale : **Non**.
- Fonctionnalités financières : « Mon appli ne propose aucune de ces fonctionnalités ».
- Santé : **aucune fonctionnalité de santé** (l'app suit la santé d'un cheval, pas d'une personne).

## Tâche 8 : Catégorie et coordonnées (« Paramètres de la fiche Play Store »)
- Type : Appli. Catégorie : **Sports**. Tags : choisis jusqu'à 5 parmi ce qui existe autour de sport, équitation, animaux, suivi d'activité, calendrier.
- E-mail : celui qui est proposé (sinon, demande-le-moi). Site web : `https://horsetrack.fr`. Pas de téléphone.

## Tâche 9 : Fiche Play Store principale (français, textes seulement)
Nom de l'appli (30 max) :
```
Horsetrack : suivi du cheval
```
Description courte (80 max) :
```
Soins, séances GPS, concours et planning de ton cheval, au même endroit.
```
Description complète :
```
Toi et ton cheval, organisés.

Horsetrack réunit tout le suivi de ton cheval au même endroit : séances, soins, concours, papiers et budget. Fini les ordonnances perdues, le vermifuge oublié ou le carnet resté à l'écurie. Tu démarres en une minute : ton cheval, puis son premier soin ou sa première séance.

SÉANCE EN DIRECT, GRATUITE POUR TOUS
• Chrono, distance, allures (pas, trot, galop) et tracé GPS, même écran verrouillé
• Sécurité en balade (Premium) : sans mouvement pendant 5 minutes, tes proches sont prévenus
• Relecture de la séance, vitesse et dénivelé
• Partage ta séance en story ou en carré
• Export GPX

SUIVI SANTÉ
• Véto, maréchal, ostéo, dentiste, vaccins, vermifuges : tout est noté, avec les prochaines échéances
• Un rappel avant chaque rendez-vous (1 à la fois en gratuit, illimités avec Premium)
• Carnet de santé exportable en PDF, à envoyer au véto en un geste
• Un coach IA qui répond d'après le carnet de ton cheval (il ne remplace pas ton vétérinaire). 3 questions offertes, puis 30 par mois avec Premium
• Contacts : véto, maréchal, coach, un toucher pour appeler

PLANNING ET JOURNAL
• Planifie tes séances, coche-les une fois faites
• Une liste « À faire » pour ne rien oublier, pour un cheval, plusieurs ou tous (gratuit)
• Créneaux réguliers : « mardi 18 h, cours » revient chaque semaine (Premium)
• Journal d'entraînement avec la météo du jour, alertes gel, chaleur, vent et orage
• Ta série de la semaine, le défi du mois et tes badges
• Ton année avec ton cheval, en story à partager

CONCOURS
• Prépare tes concours, épreuve par épreuve (Premium)

PAPIERS ET BUDGET
• Photographie ordonnances et factures, elles sont rangées et retrouvées en deux secondes (Premium)
• Suis tes dépenses, et avec Premium, ce qui est payé et ce qui reste à régler
• Exporte les dépenses d'une année en PDF ou en tableur (Premium)

À PLUSIEURS
• Invite gratuitement une personne par cheval en lecture seule : ta demi-pension, ton coach ou ton groom suit le planning et les soins
• Avec Premium, chacun ses droits : ta DP note ses séances, ton groom les soins courants, ton budget reste à toi

GRATUIT POUR COMMENCER
La version gratuite suit 1 cheval avec le planning, l'agenda, les dépenses, la séance en direct et un rappel à la fois. Horsetrack Premium ajoute les chevaux illimités, les rappels illimités, tout l'historique, le coffre-fort de papiers, les concours détaillés, les créneaux réguliers, le rapport du mois, l'export des dépenses et le partage avec droits d'écriture.

ABONNEMENT PREMIUM : essai gratuit d'1 mois, puis abonnement mensuel ou annuel au prix affiché dans l'app avant l'achat. Le paiement est débité sur ton compte Google Play à la fin de l'essai. L'abonnement se renouvelle automatiquement, sauf si tu l'annules avant la fin de la période en cours, à tout moment dans Google Play > Paiements et abonnements > Abonnements.

Conditions d'utilisation : https://api-mu-tan-94.vercel.app/cgu
Politique de confidentialité : https://api-mu-tan-94.vercel.app/confidentialite
```
**N'envoie aucune image** (icône, bannière, captures) : je les fournirai. Enregistre la fiche même si Google signale que les images manquent ; s'il refuse d'enregistrer sans images, note-le et passe à la suite.

## Tâche 10 : Traduction anglaise de la fiche (facultatif, seulement si tout le reste est fait)
« Fiche Play Store principale » > « Gérer les traductions » > ajouter **Anglais (États-Unis) – en-US** :
- Nom : `Horsetrack: Horse Tracker`
- Description courte : `Care, GPS rides, competitions and planning for your horse, all in one place.`
- Description complète : traduis fidèlement la description française ci-dessus en anglais (tutoiement → « you », « Google Play > Payments & subscriptions > Subscriptions »), sans rien ajouter.
N'utilise **pas** la traduction automatique de Google si elle remplace le texte.

## Tâche 11 : Préparer le test fermé (sans release)
Menu « Tester et publier » > « Tests » > « Tests fermés ».
- Si un canal existe déjà (souvent « Alpha » ou « Closed testing »), ouvre-le ; sinon, crée un canal nommé `Testeurs`.
- Pays et régions : **France, Belgique, Suisse, Luxembourg**.
- Testeurs : crée une liste d'adresses e-mail nommée `Testeurs Horsetrack`, **vide** (je l'ajouterai moi-même). N'invente aucune adresse.
- Commentaires des testeurs : URL ou e-mail de commentaires = `https://api-mu-tan-94.vercel.app/support`.
- **Ne crée pas de release** et ne clique pas sur « Envoyer pour examen ».

## Compte rendu final (obligatoire)
Un tableau « tâche / fait ou problème / détail » (une ligne par tâche, de 1 à 11), puis :
1. ce qui reste à faire à la main (au moins : identifiants du compte de démo, adresses des testeurs, icône, bannière, captures, premier .aab) ;
2. toute alerte rouge ou orange vue dans la Play Console ;
3. le type de compte développeur affiché (personnel ou organisation) et, s'il est indiqué, le nombre de testeurs et de jours exigés avant la production.
