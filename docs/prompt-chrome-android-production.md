# Prompt Claude in Chrome : fiche Play Store et release de production Android 1.3.2

À coller dans l'extension Claude in Chrome, depuis un onglet connecté à la
Play Console (app Horsetrack). Tout ce qui suit la ligne `---`.

---

Tu m'aides à préparer la première mise en production Android de mon app **Horsetrack** (package `com.horsetrack.app`) dans la Google Play Console : la fiche Play Store, puis la release de production avec le build **6 (1.3.2)**. Avance tâche par tâche et relis chaque écran avant de cliquer sur « Enregistrer ».

## Règles absolues

- **N'envoie rien pour examen.** Ne clique ni sur « Envoyer les modifications pour examen », ni sur « Envoyer pour examen », ni sur « Lancer le déploiement en production ». Tu prépares tout et tu enregistres ; c'est moi qui envoie.
- **Seul le build avec le code de version 6 peut aller en production.** Les codes de version 4 et 5 ne doivent JAMAIS être ajoutés à la release de production : ce sont des builds de test. Si la Play Console ajoute d'office un autre build, retire-le ; si tu n'y arrives pas, arrête-toi.
- Ne touche ni aux prix, ni aux abonnements, ni aux testeurs, ni aux utilisateurs et autorisations, ni aux informations de paiement.
- Ne saisis aucun mot de passe. Si une connexion, une validation en deux étapes ou un CAPTCHA est demandé, arrête-toi.
- Tu ne peux pas déposer de fichiers depuis mon ordinateur : pour chaque image, arrête-toi, dis-moi quel fichier mettre à quel endroit, puis reprends quand je te dis « fait ».
- N'utilise pas la traduction automatique de Google.
- Si un écran ne correspond pas à ce que je décris, ou si un choix n'est pas prévu ici, arrête-toi et demande-moi au lieu de deviner.

## Tâche 1 : état des lieux

1. **Tableau de bord** de l'app : liste chaque tâche du bloc « Configurer votre appli » (ou « Préparer la publication ») qui n'est pas cochée.
2. **Règles et programmes → Contenu de l'appli** : liste chaque ligne marquée « Action requise » ou « À traiter » (par exemple la déclaration du service de premier plan pour la position, ou l'accès aux applis). N'y réponds pas : note-les pour moi.
3. Dis-moi le type de compte développeur affiché (personnel ou organisation), et si la Play Console exige un test fermé avant d'accéder à la production.

Si l'accès à la production est bloqué, arrête-toi après cette tâche et montre-moi pourquoi.

## Tâche 2 : fiche Play Store principale (français)

**Développer → Présence sur le Play Store → Fiche Play Store principale** (ou « Développer la présence sur le Store »). La langue par défaut doit être **Français (France) – fr-FR**.

Vérifie les trois textes. S'ils diffèrent, remplace-les exactement par ceux-ci :

Nom de l'appli :
```
Horsetrack : suivi du cheval
```
Description courte :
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

**Images** : arrête-toi et demande-moi de déposer, depuis le dossier `Bureau/Horsetrack-Play-visuels` :
- **Icône de l'appli** (512 × 512) : `icone-512.png`
- **Image de présentation** (1024 × 500) : `fr/banniere-1024x500.png`
- **Captures d'écran pour téléphone**, dans cet ordre : `fr/01-hub.png`, `02-sante.png`, `03-today.png`, `04-planning.png`, `05-coach.png`, `06-budget.png`, `07-partage.png`, `08-journal.png`
- Laisse vides les captures pour tablette, Chromebook et Android XR, ainsi que la vidéo.

Quand j'ai déposé les images, vérifie que l'icône, la bannière et les 8 captures apparaissent dans l'ordre, puis **Enregistrer**.

## Tâche 3 : fiche en anglais (en-US)

Même page → **Gérer les traductions** → ajoute **Anglais (États-Unis) – en-US** si elle n'existe pas encore. Vérifie ou remplace :

- Nom : `Horsetrack: Horse Tracker`
- Description courte : `Care, GPS rides, competitions and planning for your horse, all in one place.`
- Description complète : si elle est vide ou ne correspond pas, traduis fidèlement la description française ci-dessus en anglais (« tu » devient « you » ; « Google Play > Payments & subscriptions > Subscriptions » ; garde les deux liens tels quels), sans rien ajouter ni retirer.

Images de la langue en-US : arrête-toi et demande-moi de déposer `en/banniere-1024x500.png` puis `en/01-hub.png` à `en/08-journal.png`, dans l'ordre. L'icône est commune à toutes les langues. **Enregistrer**.

## Tâche 4 : préparer la release de production (sans l'envoyer)

**Tester et publier → Production**.

1. **Pays et régions** : dis-moi quels pays sont déjà sélectionnés. N'en ajoute aucun et n'en retire aucun : je déciderai.
2. **Créer une release** → **Ajouter depuis la bibliothèque** → choisis l'app bundle avec le **code de version 6** (version 1.3.2), et lui seul. Rappel : jamais 4 ni 5.
3. Nom de la release : `6 (1.3.2)`
4. Notes de version (remplace tout le contenu de la case) :
```
<fr-FR>
Première version Android de Horsetrack : suivi des soins avec rappels, planning des séances, journal, budget et partage avec l'équipe du cheval.
</fr-FR>
<en-US>
First Android release of Horsetrack: care tracking with reminders, ride planning, journal, budget and sharing with your horse's team.
</en-US>
```
5. **Suivant** : recopie-moi tous les avertissements et toutes les erreurs de l'écran de vérification, mot pour mot.
6. **Enregistrer** comme brouillon. Ne clique pas sur « Lancer le déploiement en production » ni sur « Envoyer pour examen ». Si un pourcentage de déploiement est demandé, laisse la valeur proposée et note-la.

## Tâche 5 : vue d'ensemble de la publication

**Vue d'ensemble de la publication** : liste les modifications en attente d'envoi pour examen, et dis-moi si « Publication gérée » est activée ou non. N'envoie rien.

## Compte rendu attendu

Un tableau : tâche, état (fait / à faire par moi / problème), détail. Puis :
- les tâches de configuration et les lignes « Action requise » non faites (tâche 1) ;
- les pays sélectionnés en production ;
- le code de version de la release de production (doit être 6) ;
- tous les avertissements et toutes les erreurs vus, mot pour mot ;
- ce qu'il me reste à cliquer pour envoyer en examen.
