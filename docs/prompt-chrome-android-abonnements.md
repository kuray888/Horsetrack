# Prompt Claude in Chrome : abonnements Android (Play Console + RevenueCat)

À coller dans l'extension Claude in Chrome, depuis un onglet connecté à la
Play Console (compte Horsetrack). Tout ce qui suit la ligne `---`.

---

Tu m'aides à préparer les abonnements Android de mon app **Horsetrack** (package `com.horsetrack.app`) dans la Google Play Console, puis à les relier à RevenueCat. Avance tâche par tâche, et vérifie chaque écran avant de cliquer sur « Enregistrer » ou « Activer ».

## Règles absolues

- Ne publie RIEN en production et n'envoie rien pour examen. Seul le **test interne** est autorisé.
- Ne saisis aucun mot de passe et ne touche ni aux moyens de paiement, ni au profil marchand, ni aux coordonnées bancaires. Si la Play Console demande un profil de paiement (compte marchand) avant de créer un abonnement, **arrête-toi et dis-le-moi**.
- N'invente aucun prix et n'en change aucun : utilise exactement ceux indiqués ci-dessous.
- Ne télécharge pas et n'envoie pas de fichier de clé (JSON de compte de service) : je m'en occupe. Dis-moi simplement quand c'est à mon tour.
- Si un écran ne correspond pas à ce que je décris, ou si un choix n'est pas prévu ici, arrête-toi et demande-moi au lieu de deviner.
- À la fin, donne-moi un tableau : tâche, état (fait / à faire par moi / problème), détail.

## Tâche 1 : terminer la release de test interne

Play Console → Horsetrack → **Tester et publier → Tests → Test interne**.
- Si une release est en brouillon : vérifie que l'app bundle avec le **code de version 4** (version 1.3.2) est bien listé.
- Nom de la version : `4 (1.3.2) – test interne`
- Notes de version (remplace tout le contenu de la case) :
```
<fr-FR>
Première version Android de Horsetrack : suivi des soins avec rappels, planning des séances, journal, budget et partage avec l'équipe du cheval.
</fr-FR>
```
- **Suivant**, lis les avertissements (note-les pour moi ; les avertissements ne bloquent pas, les erreurs oui), puis **Enregistrer et publier** sur la piste de test interne uniquement.
- Onglet **Testeurs** : s'il n'y a aucune liste, crée-en une nommée `Équipe Horsetrack` et arrête-toi pour que j'y ajoute les adresses.

## Tâche 2 : créer les deux abonnements

Play Console → **Monétiser avec Play → Produits → Abonnements → Créer un abonnement**. Les identifiants sont définitifs : recopie-les exactement, en minuscules.

### Abonnement mensuel
- ID produit : `grand_prix_monthly`
- Nom : `Premium mensuel`
- Forfait de base → **Ajouter un forfait de base** :
  - ID : `monthly`
  - Type : **Renouvellement automatique**
  - Période de facturation : **1 mois**
  - Délai de grâce : valeur par défaut ; changement d'abonnement : valeur par défaut
  - Prix : **3,99 EUR** pour la France (bouton « Définir les prix ») ; laisse Google convertir pour les autres pays proposés
  - Enregistre, puis **Activer** le forfait de base
- Offre → **Ajouter une offre** sur le forfait `monthly` :
  - ID : `essai-1-mois`
  - Éligibilité : **Acquisition de nouveaux clients → l'utilisateur n'a jamais eu cet abonnement**
  - Phase : **Essai sans frais**, durée **1 mois**
  - Enregistre, puis **Activer** l'offre

### Abonnement annuel
- ID produit : `grand_prix_annual`
- Nom : `Premium annuel`
- Forfait de base : ID `annual`, **Renouvellement automatique**, période **1 an**, prix **39,99 EUR** pour la France, conversion automatique ailleurs, puis **Activer**
- Offre : ID `essai-1-mois`, même éligibilité, **Essai sans frais de 1 mois**, puis **Activer**

Vérifie à la fin que les deux abonnements sont **Actifs**, chacun avec un forfait actif et une offre d'essai active.

## Tâche 3 : préparer l'accès de RevenueCat à Google Play

RevenueCat doit lire les achats Android grâce à un compte de service Google Cloud. Suis la page de RevenueCat « Creating Play Service Credentials » (https://www.revenuecat.com/docs/service-credentials/creating-play-service-credentials) et applique-la ainsi :

1. **Google Cloud Console** (projet lié à la Play Console ; s'il n'y en a pas, crée-en un nommé `horsetrack-play`) :
   - active **Google Play Android Developer API** et **Google Play Developer Reporting API** ;
   - **IAM → Comptes de service → Créer** : nom `revenuecat`, rôles **Pub/Sub Admin** et **Monitoring Viewer** ;
   - n'en crée PAS la clé JSON : dis-moi que c'est à mon tour (« Gérer les clés → Ajouter une clé → JSON »), et donne-moi l'adresse e-mail du compte de service.
2. **Play Console → Utilisateurs et autorisations → Inviter un utilisateur** : l'adresse e-mail du compte de service, avec accès à l'app Horsetrack et ces autorisations : **Afficher les informations de l'application (lecture seule)**, **Afficher les données financières**, **Gérer les commandes et les abonnements**. Rien d'autre (surtout pas administrateur). Envoie l'invitation.

## Tâche 4 : RevenueCat (app.revenuecat.com, projet Horsetrack)

1. **Apps & providers → + New → Google Play Store** :
   - nom de l'app : `Horsetrack (Android)` ; package : `com.horsetrack.app`
   - Service Account Credentials JSON : **arrête-toi**, c'est moi qui envoie le fichier. Préviens-moi que la validation peut prendre jusqu'à 36 heures chez Google.
2. Une fois les identifiants acceptés (sinon, note « en attente » et passe à la suite) :
   - **Product catalog → Products** : importe ou ajoute les produits Android `grand_prix_monthly:monthly` et `grand_prix_annual:annual` ;
   - **Entitlements → `grand_prix`** : rattache-y les deux produits Android (garde les produits iOS déjà présents, n'en retire aucun) ;
   - **Offerings → l'offering marquée « Current »** : dans le package `grand_prix_monthly`, ajoute le produit Android `grand_prix_monthly:monthly` ; dans le package `grand_prix_annual`, ajoute `grand_prix_annual:annual`. Ne modifie pas les produits iOS, ni les métadonnées de l'offering.
3. **Notifications en temps réel** (recommandé) : dans l'app Android de RevenueCat, section **Google developer notifications**, connecte Google Pub/Sub, puis copie l'identifiant du sujet dans la Play Console (**Monétiser avec Play → Configuration de la monétisation → Notifications en temps réel pour les développeurs**) et envoie la notification de test.
4. **Project settings → API keys** : donne-moi la clé publique de l'app Android (elle commence par `goog_`). C'est une clé publique : tu peux l'afficher.

## Compte rendu attendu

Le tableau des tâches, puis :
- la clé `goog_…` ;
- l'adresse e-mail du compte de service ;
- ce qui m'attend (clé JSON, testeurs, validation Google en attente…) ;
- tout avertissement vu dans la Play Console.
