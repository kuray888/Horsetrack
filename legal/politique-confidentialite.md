# Politique de Confidentialité — Horsetrack

> **Brouillon de travail — pas une validation juridique.** Rédigé à partir du fonctionnement réel de l'app (vérifié dans le code : ce qui est collecté, où c'est stocké, à qui c'est transmis), pas d'un modèle générique. À faire relire par un professionnel du droit avant publication, et à tenir à jour si de nouvelles fonctionnalités changent les traitements décrits ici. Remplace les passages entre crochets `[...]` avant publication.

**Dernière mise à jour : 4 décembre 2026 (scan de documents)**

## 1. Qui sommes-nous

Léa Lilou VERCASSON, Entrepreneur individuel (micro-entreprise), 14 Rue Robert Esnault-Pelterie, 78117 Toussus-le-Noble (immatriculée sous le numéro SIREN 981 898 125, SIRET 981 898 125 00027) (« nous »), éditrice de l'application Horsetrack, est responsable du traitement des données décrites dans cette politique.

Contact pour toute question relative à vos données : horsetrack.app@gmail.com.

## 2. Données que nous collectons

| Catégorie | Détail | Collectée quand |
|---|---|---|
| Compte | Adresse email, mot de passe (chiffré, géré par Supabase Auth) ; avec « Continuer avec Apple » ou « Continuer avec Google », l'identifiant transmis par ce service | Création de compte |
| Profil cavalier | Niveau, discipline principale, fréquence de monte, objectif, notes libres | Onboarding / modification du profil |
| Profil cheval | Nom, photo (optionnelle), année de naissance, sexe, race, taille, poids, discipline, niveau, forme physique, charge de travail, points forts/faibles, tempérament, conditions de santé, historique de blessures | Onboarding / modification du profil |
| Agenda, journal, finances | Rendez-vous, notes de journal (humeur, activité, météo), documents du coffre-fort, dépenses liées à un cheval | Utilisation normale de l'app |
| Données d'abonnement | Statut d'abonnement (essai, actif, expiré), identifiant RevenueCat — **pas vos moyens de paiement**, traités exclusivement par Apple/Google | Souscription à un abonnement |
| Données techniques | Jeton de session, identifiant utilisateur, date de dernière mise à jour | Utilisation normale de l'app |
| Mesure d'usage | Écrans consultés et actions effectuées dans l'app (ex. « formule annuelle choisie », « rappel créé », code promo accepté), version de l'app, système du téléphone, rattachés à votre identifiant utilisateur — **jamais** le contenu de vos fiches (noms, notes, documents) | Utilisation normale de l'app |
| Photos prises avec l'appareil | Photo d'un cheval, d'une ordonnance ou d'une facture, uniquement quand vous choisissez « Prendre une photo » | Ajout d'une photo ou d'un document |
| Parcours des séances en direct | Positions GPS pendant une séance que vous démarrez vous-même, y compris écran verrouillé : tracé simplifié, distance, vitesse et temps passé à chaque allure, enregistrés avec la séance. Rien n'est collecté en dehors d'une séance en cours, ni quand vous la démarrez sans GPS | Séance en direct |
| Fiche complémentaire du cheval | Numéros SIRE, UELN et de transpondeur, assureur et numéro de contrat, écurie, ration alimentaire, organisation de la demi-pension (prénom, jours, participation) ; visibles par les personnes avec qui vous partagez le cheval | Saisie dans la fiche du cheval |
| Carnet de contacts | Nom, métier, téléphone, email et notes des professionnels que vous ajoutez (vétérinaire, maréchal…) | Profil → Mes contacts |
| Vidéos du journal | Vidéo d'une minute au plus que vous choisissez d'ajouter à un souvenir (Premium) | Ajout d'une vidéo |
| Parrainage | Votre code de parrainage, et le lien entre votre compte et celui de l'ami qui vous a parrainé | Partage ou saisie d'un code |
| Coach (Premium) | Les questions que vous posez au coach. Pour y répondre, l'Application envoie des faits calculés sur votre cheval (âge, niveau, discipline, conditions de santé, blessures en cours, séances des dernières semaines, soins et échéances, concours, dépenses par catégorie, poids, ressenti du journal, météo prévue) — **jamais** son nom, le vôtre, votre email, ni ses numéros SIRE, de transpondeur ou d'assurance, ni vos notes libres. Nous gardons la suggestion du jour et le résumé du mois ; pour chaque appel, seulement des compteurs techniques (taille, coût, issue), jamais le contenu des questions | Carte « Ton coach », écran du coach |
| Scan d'un document (3 scans offerts aux comptes gratuits, puis Premium) | La photo d'une facture, d'une ordonnance, d'un carnet de vaccination ou d'un ticket que vous choisissez de scanner. Elle est envoyée à nos serveurs, lue par le modèle d'intelligence artificielle, puis **effacée aussitôt** : nous ne la gardons pas, et seuls des compteurs techniques (taille, coût, issue) restent pour chaque scan. Ce qui a été lu (date, type de soin, praticien, montant, prochaine échéance écrite) vous est proposé dans le formulaire de l'Application, et **rien n'est enregistré tant que vous ne l'avez pas validé**. Une photo peut montrer des informations personnelles écrites sur le document (votre nom, votre adresse, celle du praticien) : ne scannez que ce que vous acceptez de transmettre. **Rien n'est envoyé sans votre accord** : l'Application vous le demande au premier scan (écran « Autoriser le scan IA ? »), et vous pouvez le retirer à tout moment depuis cet écran | Bouton « Scanner un document » (« + ») |
| Fil d'un cheval | Commentaires et réactions sur une séance ou un souvenir, visibles par le propriétaire et les personnes avec qui le cheval est partagé ; signalements d'un commentaire | Commentaires, réactions, signalement |
| Notifications push | Jeton de notification de votre téléphone et langue de l'app, pour vous prévenir d'un nouveau commentaire | Notifications déjà autorisées |
| Sécurité en balade (facultative) | Votre prénom, le nom et l'adresse email des proches (3 au plus) que vous choisissez, et votre dernière position pendant la balade. Ces proches reçoivent un lien de suivi et, si besoin, une alerte. Seule la dernière position est conservée ; elle est supprimée 7 jours après la fin de la balade | Séance en direct avec « Prévenir mes proches » activé |

**Nous ne collectons pas** : votre localisation en dehors d'une séance en direct que vous démarrez vous-même, le carnet de contacts de votre téléphone, des données de navigation publicitaire, ni aucun identifiant à des fins de tracking publicitaire — l'Application n'intègre aucun SDK publicitaire. La mesure d'usage ci-dessus sert uniquement à améliorer l'Application ; elle n'est ni revendue, ni croisée avec des données d'autres applications ou sites.

**Précision sur les données de santé** : les informations relatives à l'état de santé saisies dans l'Application concernent votre **cheval** (blessures, conditions de santé), pas vous-même — il ne s'agit pas de données de santé au sens du RGPD pour ce qui vous concerne personnellement.

## 3. À quoi servent ces données

- Créer et gérer votre compte.
- Fournir les fonctionnalités de suivi de l'Application (planning, agenda, journal, coffre-fort, finances, objectifs).
- Envoyer les rappels et notifications que vous avez programmés (push et email), et les emails liés à un partage de cheval que vous initiez.
- Permettre le partage d'un cheval avec une demi-pension ou un coach que vous invitez, et les échanges dans le fil de ce cheval (avec notification des participants, et traitement des signalements sous 24 h).
- Faire fonctionner le coach (Premium) : proposer la prochaine séance, répondre à vos questions sur le carnet du cheval, résumer chaque mois. Le coach ne donne aucun avis vétérinaire.
- Lire un document que vous scannez (3 scans offerts aux comptes gratuits, puis Premium) pour préremplir le formulaire de soin ou de dépense, que vous vérifiez avant d'enregistrer.
- Gérer votre abonnement et votre période d'essai.
- Assurer la sécurité du service (authentification, limitation d'usage abusif).
- Comprendre comment l'Application est utilisée (écrans qui posent problème, fonctions utiles ou ignorées) pour l'améliorer.

Nous ne revendons aucune de vos données et ne les utilisons à aucune fin publicitaire.

## 4. Base légale du traitement

Le traitement de vos données repose sur l'exécution du contrat qui nous lie (fourniture du service que vous avez demandé en créant un compte), et, pour les notes libres et données optionnelles, sur votre consentement explicite lors de leur saisie. La mesure d'usage repose sur notre intérêt légitime à améliorer l'Application ; vous pouvez vous y opposer en nous écrivant à l'adresse de contact ci-dessus.

## 5. À qui transmettons-nous vos données

Nous faisons appel à des prestataires techniques tiers, strictement nécessaires au fonctionnement du service :

| Prestataire | Rôle | Données concernées |
|---|---|---|
| **Supabase** | Hébergement de la base de données, authentification et stockage des documents du coffre-fort (serveurs situés en Union Européenne) | Toutes les données listées en section 2 |
| **Resend** | Envoi des emails de rappel de rendez-vous, d'invitation à partager un cheval, et de sécurité en balade (lien de suivi, alerte) | Adresse email du destinataire, contenu de l'email (nom du cheval, type de rendez-vous ou d'invitation ; pour la sécurité en balade, votre prénom et un lien vers votre dernière position) |
| **RevenueCat** | Gestion des abonnements et synchronisation avec Apple/Google | Statut d'abonnement, identifiant utilisateur |
| **Apple (App Store) / Google (Play Store)** | Traitement des paiements d'abonnement | Moyens de paiement (nous n'y avons jamais accès) |
| **PostHog** | Mesure d'usage de l'Application (serveurs situés en Union Européenne) | Mesure d'usage décrite en section 2, identifiant utilisateur |
| **Anthropic** | Modèle d'intelligence artificielle du coach et du scan de documents (Claude), appelé uniquement par nos serveurs | Les faits sur le cheval décrits en section 2 (rubrique « Coach »), le texte de vos questions, et la photo des documents que vous choisissez de scanner. Anthropic n'utilise pas ces données pour entraîner ses modèles et ne les conserve que pour une durée limitée prévue par ses conditions commerciales |
| **Expo (Expo Push)** | Acheminement des notifications push vers Apple et Google | Jeton de notification, titre et début du commentaire notifié, nom du cheval |

Resend, Anthropic et Expo étant basés aux États-Unis, l'envoi d'emails, les appels au coach, le scan de documents et l'acheminement des notifications constituent des transferts de données hors Union Européenne, encadrés par les clauses contractuelles types (CCT) prévues par la réglementation européenne.

## 6. Durée de conservation

Vos données sont conservées tant que votre compte est actif. Si vous supprimez votre compte (Profil → Supprimer mon compte), l'ensemble de vos données — profil, chevaux, planning, agenda, journal, coffre-fort, finances — est supprimé immédiatement et de façon irréversible de nos serveurs.

## 7. Vos droits

Conformément au Règlement Général sur la Protection des Données (RGPD), vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité sur vos données.

- **Portabilité** : Profil → Exporter mes données, qui produit vos données en fichiers lisibles par un tableur.
- **Suppression** : directement depuis l'Application, à tout moment, sans avoir besoin de nous contacter (Profil → Supprimer mon compte).
- **Accès / rectification / autres demandes** : en nous contactant à horsetrack.app@gmail.com.
- Vous disposez également du droit d'introduire une réclamation auprès de la CNIL (www.cnil.fr) si vous estimez que vos droits ne sont pas respectés.

## 8. Sécurité

- Les données sont protégées par des règles d'accès strictes au niveau de la base de données (chaque utilisateur ne peut accéder qu'à ses propres données).
- Le verrouillage par biométrie (Face ID / empreinte digitale), si vous l'activez, est traité **entièrement sur votre appareil** — aucune donnée biométrique n'est envoyée à nos serveurs ni stockée par nous.
- Les mots de passe ne sont jamais stockés en clair.

## 9. Mineurs

L'Application n'est pas destinée aux enfants de moins de 15 ans sans l'autorisation d'un titulaire de l'autorité parentale. Nous ne collectons pas sciemment de données concernant des enfants en dessous de cet âge sans cette autorisation.

## 10. Modifications de cette politique

Cette politique peut être mise à jour pour refléter une évolution du service ou de la réglementation. Toute modification substantielle vous sera notifiée dans l'Application.

## 11. Contact

Pour toute question relative à cette politique ou à vos données personnelles : horsetrack.app@gmail.com.
