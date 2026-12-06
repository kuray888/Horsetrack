# Prompt pour l'extension Chrome (Claude in Chrome) : paramétrer la version 1.3.2 dans App Store Connect

À coller tel quel dans l'extension, dans un onglet où tu es déjà connecté à App Store Connect.
Les captures et les images de l'événement sont dans `~/Desktop/Horsetrack-App-Store-1.3.2/`.

---

Tu es mon assistant pour paramétrer la mise à jour 1.3.2 de mon app iOS « Horsetrack : suivi du cheval » dans App Store Connect. Travaille en autonomie, étape par étape, dans l'ordre, sans me poser de question sauf si une règle ci-dessous t'y oblige. L'interface peut être en français ou en anglais : adapte-toi.

## Règles (à respecter strictement)
- App : Horsetrack, identifiant Apple 6786889092 (https://appstoreconnect.apple.com/apps/6786889092). Version à préparer : **1.3.2**. Ne touche à aucune autre version.
- **Tu ne cliques JAMAIS sur « Ajouter pour vérification » / « Soumettre pour examen » / « Submit for Review ».** Tu prépares tout, puis tu t'arrêtes et tu me dis que c'est prêt : c'est moi qui envoie.
- Ne modifie aucun prix, aucune devise, aucune formule d'abonnement, aucune information bancaire, fiscale ou juridique, aucun contrat, aucun utilisateur, aucune clé d'API. Ne supprime rien, sauf les anciennes captures d'écran de la version 1.3.2 une fois les nouvelles envoyées (étape 6).
- Si une connexion, un code à deux facteurs ou un CAPTCHA est demandé, arrête-toi et dis-le-moi. N'essaie jamais de contourner. Ne saisis jamais un mot de passe.
- Si un champ ou un bouton ne ressemble pas à ce que je décris, ne devine pas : note-le dans ton compte rendu final et passe à l'étape suivante.
- Ne change pas les textes qui ne sont pas listés ici (nom de l'app, sous-titre, mots-clés, description, URL d'assistance et de confidentialité, catégorie, classification d'âge, informations de connexion pour la revue). Garde-les tels quels.
- Après chaque étape, vérifie par une capture ou une relecture que la valeur est bien enregistrée (clique sur « Enregistrer » / « Save » quand il existe) et note « fait » ou « problème ».

## Étape 1 : la version 1.3.2
Ouvre l'app, onglet « App Store » (ou « Distribution »), colonne de gauche. Si la version **1.3.2** existe dans « Préparer pour la soumission », ouvre-la. Sinon, clique sur « + » à côté de « iOS App » et crée la version `1.3.2`.

## Étape 2 : le build
Dans la section « Build » de la version 1.3.2, clique sur « Ajouter un build » / « Choisir un build » et sélectionne le **build 55** (version 1.3.2). **Pas le 53 ni le 54.** Si le build 55 n'apparaît pas, dis-le-moi et arrête cette étape (ne choisis pas un autre build). Si Apple pose la question du chiffrement / de la conformité d'exportation : réponds « Aucun des algorithmes mentionnés ci-dessus » (l'app utilise uniquement le chiffrement standard d'Apple).

## Étape 3 : « Nouveautés de cette version » (champ « What's New »)
Langue **Français** (colle exactement, avec les puces « • ») :
```
• Nouveau design, plus clair et plus chaleureux, en clair comme en sombre
• Ajoute une séance, un soin, une dépense ou un souvenir en deux touchers, dans une feuille dédiée, avec date et titre proposés
• Ta série de la semaine sur l'Accueil, le défi du mois en paliers et ton prochain badge
• Carnet de vie de ton cheval, mois par mois
• Ton année 2026 avec ton cheval, en story à partager
• Connexion plus simple, choix d'une date précise à l'onboarding et de nombreuses corrections
```
Langue **Anglais** (U.S. ; si l'anglais est proposé en plusieurs variantes, mets le même texte dans chacune des variantes déjà présentes) :
```
• A brand-new design, clearer and warmer, in light and dark mode
• Add a ride, care, expense or memory in two taps, in a dedicated sheet with suggested date and title
• Your weekly streak on Home, a tiered monthly challenge and your next badge
• Your horse's life book, month by month
• Your 2026 with your horse, as a story to share
• Easier sign-in, exact dates during onboarding and many fixes
```
Change de langue avec le sélecteur en haut de la page de version.

## Étape 4 : « Texte promotionnel » (170 caractères maximum)
Français :
```
Nouveau : ton année 2026 avec ton cheval, en story à partager. Séances, kilomètres, plus longue série et photo de l'année.
```
Anglais :
```
New: your 2026 with your horse, as a story to share. Sessions, kilometres, longest streak and photo of the year.
```

## Étape 5 : notes pour l'App Review
Dans « Informations de connexion / Notes de l'examen », **garde les notes et le compte de démo déjà présents** et AJOUTE à la fin, sur une nouvelle ligne, ce paragraphe (ne modifie ni le nom d'utilisateur ni le mot de passe) :
```
New in 1.3.2: a brand-new design and a year-in-review story. On the Home tab, tap the card "Your 2026 with {horse} is ready" (shown from December 1 to January 15), or open a horse and tap "2026 review". Tap the right side of the screen to go forward and the left side to go back. "Share this screen" opens the iOS share sheet with an image. The budget and comparison screens are Premium previews with a button to the paywall; everything else is free. The paywall shows the Premium subscription (monthly and annual, 1-month free trial) with Restore Purchases, Terms of Use and Privacy Policy links. The demo account has enough data for the story.
```

## Étape 6 : les captures d'écran (10 en français, 10 en anglais)
Les fichiers sont dans `~/Desktop/Horsetrack-App-Store-1.3.2/` : dossier `francais/` (01 à 10) et dossier `english/` (01 à 10), nommés `01-…png` à `10-…png`, taille 1290 × 2796 (iPhone 6,9").
1. Pour la localisation **Français** : section « iPhone » → taille « 6,9 pouces » (ou « 6.9" Display »). Envoie les 10 images **dans l'ordre 01 → 10**. Vérifie que l'ordre affiché est 01, 02, 03… 10 (sinon, fais-les glisser pour les remettre dans l'ordre).
2. Même chose pour la localisation **Anglais** avec le dossier `english/`.
3. Si App Store Connect propose d'autres tailles obligatoires (6,5 pouces, 6,3 pouces, etc.) et que les captures 6,9" ne s'y reportent pas automatiquement, dis-le-moi dans le compte rendu : n'invente pas d'images.
4. **Seulement quand les 10 nouvelles images d'une langue sont envoyées et affichées**, supprime les ANCIENNES captures de cette langue (celles qui ne portent pas les nouveaux noms). Ne supprime rien avant.
Si tu ne peux pas choisir des fichiers sur mon ordinateur depuis le navigateur, ne perds pas de temps : écris-moi « captures à glisser à la main (français / anglais) » dans le compte rendu, et continue avec l'étape 7.

## Étape 7 : vérifications (ne modifie rien, sauf mention contraire)
a. **Confidentialité de l'app** (onglet « Confidentialité de l'app » / « App Privacy ») : relève les types de données déclarés. Ils doivent correspondre à : e-mail, identifiant utilisateur, position précise, photos, contenu fourni par l'utilisateur (carnet, documents, journal), historique d'achats, interactions avec le produit, données de plantage. Dis-moi s'il en manque ou s'il y en a en trop. Ne modifie rien.
b. **Offre promotionnelle NOEL** : ouvre « Abonnements » → le groupe d'abonnements Premium → l'offre / le code d'offre « NOEL » et relève : dates de validité, prix de l'offre, et **l'éligibilité des abonnés**. Elle doit être limitée à « Nouveaux abonnés » et « Abonnés expirés » (anciens abonnés), **jamais** « Abonnés actuels ». Si « Abonnés actuels » est coché ET que l'interface le permet, décoche-le uniquement. Sinon, dis-le-moi sans rien changer. Ne touche à aucun prix.
c. **Abonnements** : vérifie que les produits Premium (mensuel et annuel) sont à l'état « Prêt à envoyer » / « Ready to Submit » ou « Approuvé », sans avertissement rouge. Rapporte l'état.
d. Vérifie qu'aucun champ obligatoire de la version 1.3.2 n'est rouge ou vide (copyright, URL, etc.). Rapporte la liste.

## Étape 8 : événement in-app « Ton année 2026 » (facultatif, fais-le seulement si tout le reste est fait)
App Store Connect → ton app → « Événements in-app » → « Créer ». Si un événement du même nom existe déjà, ne le recrée pas : mets-le à jour.
- Nom de référence : `Ton année 2026 avec ton cheval`
- Badge : « Nouvelle fonctionnalité » (New Feature) · Type / objectif : « Première » (Premiere)
- Dates : début le jour de la publication de la 1.3.2 (ou le 1er décembre 2026 si l'interface l'accepte), fin le **15 janvier 2027**. Public : tous les utilisateurs.
- Accès : gratuit, aucun achat. Lien profond : `horsetrack://wrapped`
- Localisation Français : Nom (30 car.) `Ton année 2026 avec ton cheval` · Description courte (50 car.) `Revis ton année d'équitation en story` · Description longue (120 car.) `Séances, kilomètres, plus longue série et photo de l'année : ton bilan 2026 avec ton cheval, à partager en story.`
- Localisation Anglais : Nom `Your 2026 with your horse` · Description courte `Relive your riding year as a story` · Description longue `Sessions, kilometres, longest streak and photo of the year: your 2026 with your horse, to share as a story.`
- Images (dossier `evenement/`) : carte d'événement `evenement-carte-1920x1080.jpg` et image de détail `evenement-detail-1080x1920.jpg`, à mettre dans les deux langues.
- Enregistre. Ne soumets pas l'événement : il partira avec la version (c'est moi qui envoie).

## Compte rendu final (obligatoire)
Termine par un tableau « étape / fait ou problème / détail » (une ligne par étape de 1 à 8), puis :
1. la liste de ce qui reste à faire à la main ;
2. tout écart ou avertissement vu dans App Store Connect (rouge, orange) ;
3. la phrase « Tout est prêt, il ne reste qu'à cliquer sur Ajouter pour vérification » **uniquement** si les étapes 1 à 5 et 6 sont faites sans problème.
