# Soumission App Store 1.3.2 — refonte « Indigo Lin », nouveautés, Wrapped et promo de Noël

**Mise à jour du 2026-12-02** : la 1.3.1 n'a jamais été publiée (dernière version en ligne : 1.3.0). La 1.3.2
part depuis la branche `refonte/indigo-lin` (qui contient tout le contenu de la 1.3.1 et de l'ancienne 1.3.2) :
nouveau design, nouveautés, corrections, Wrapped 2026 et bandeau de la promo de Noël. Le cheval vivant reste
éteint (`LIVING_HORSE_ENABLED = false`). Avant d'envoyer en review :
- **Confidentialité de l'app** (App Store Connect) : vérifier qu'elle correspond au manifeste déclaré dans
  `app.json` (e-mail, identifiant, position précise, photos, contenu, historique d'achats, interactions, plantages).
- **Code d'offre NOEL** : éligibilité « Nouveaux abonnés » et « Abonnés expirés » seulement (jamais « Abonnés
  actuels ») : un compte en essai ne peut pas l'utiliser, et l'app ne la lui montre pas.

## Nouveautés de la refonte (FR)

• Nouveau design, plus clair et plus chaleureux, en clair comme en sombre
• Ajoute une séance, un soin, une dépense ou un souvenir en deux touchers, dans une feuille dédiée, avec date et titre proposés
• Ta série de la semaine sur l'Accueil, le défi du mois en paliers et ton prochain badge
• Carnet de vie de ton cheval, mois par mois
• Ton année 2026 avec ton cheval, en story à partager
• Connexion plus simple, choix d'une date précise à l'onboarding et de nombreuses corrections

## What's New (EN)

• A brand-new design, clearer and warmer, in light and dark mode
• Add a ride, care, expense or memory in two taps, in a dedicated sheet with suggested date and title
• Your weekly streak on Home, a tiered monthly challenge and your next badge
• Your horse's life book, month by month
• Your 2026 with your horse, as a story to share
• Easier sign-in, exact dates during onboarding and many fixes

---

## (Historique) Préparation du 29/11, Wrapped seul


Branche `release/1.3.2` (partie de la 1.3.1). À soumettre **juste après la publication de la 1.3.1**, idéalement
avant le 10 décembre (Apple ralentit fortement autour de Noël). Adresses, confidentialité, compte de revue :
inchangés (cf. `soumission-app-store-1.3.0.md`). Aucune nouvelle donnée collectée.

## Contenu de la version

- « Ton année avec {cheval} » en story plein écran (du 1er décembre au 15 janvier : bannière de l'Accueil,
  carte de la fiche du cheval) : séances et heures, kilomètres, mois le plus actif, plus longue série, photo de
  l'année, soins et concours. Chaque écran se partage en image 1080 × 1920, avec horsetrack.fr et le code de
  parrainage.
- Gratuit pour tous (il était Premium pour les comptes gratuits créés depuis le 20/11). Budget de l'année et
  comparaison avec l'année d'avant : Premium, en aperçu verrouillé.
- Partager un écran compte comme un moment positif pour la demande d'avis (plafonds inchangés). Note : iOS ne dit pas si la
  feuille de partage a été annulée, le moment compte donc aussi dans ce cas (sans risque, grâce aux plafonds).
- Une notification par an « Ton année {année} avec {cheval} est prête » : le 2 décembre à 18 h, ou le lendemain
  à 18 h si l'app est ouverte plus tard ; jamais après le 10 janvier ; seulement si les notifications sont déjà
  autorisées et que l'année a de quoi faire un bilan ; annulée dès que le Wrapped est ouvert.
- `horsetrack://wrapped` sans cheval précisé (lien de l'événement in-app) ouvre le premier cheval à soi.

**Version gelée le 29/11 au soir : plus rien n'entre dans la 1.3.2.**

## Nouveautés (FR)

• Ton année 2026 avec ton cheval, en story : séances, kilomètres, mois le plus actif, plus longue série, photo de l'année
• Partage chaque écran en story Instagram ou par message
• Le bilan de l'année est maintenant gratuit pour tous

## What's New (EN)

• Your 2026 with your horse, as a story: sessions, kilometres, busiest month, longest streak, photo of the year
• Share each screen to Instagram Stories or by message
• The year in review is now free for everyone

## Notes pour l'App Review (en anglais, à ajouter aux notes habituelles)

> New in 1.3.2: a year-in-review story. On the Home tab, tap the card "Your 2026 with {horse} is ready"
> (shown from December 1 to January 15), or open a horse and tap "2026 review". Tap the right side of the
> screen to go forward and the left side to go back. "Share this screen" opens the iOS share sheet with an
> image. The budget and comparison screens are Premium previews with a button to the paywall; everything
> else is free. The demo account has enough data for the story.

## Texte promotionnel (modifiable à tout moment, sans nouvelle version)

FR (170 caractères max) :
> Nouveau : ton année 2026 avec ton cheval, en story à partager. Séances, kilomètres, plus longue série et photo de l'année.

EN :
> New: your 2026 with your horse, as a story to share. Sessions, kilometres, longest streak and photo of the year.

À remettre en janvier : le texte promotionnel précédent (cf. `fiche-app-store-1.3.0-optimisee.md`).

## Événement in-app « Ton année 2026 » (gratuit, mis en avant par l'App Store)

App Store Connect › Horsetrack › Événements in-app › Créer :
- **Nom** (30 car.) : `Ton année 2026 avec ton cheval`
- **Description courte** (50 car.) : `Revis ton année d'équitation en story`
- **Description longue** (120 car.) : `Séances, kilomètres, plus longue série et photo de l'année : ton bilan 2026 avec ton cheval, à partager en story.`
- **Type** : Premiere (nouvelle fonctionnalité) · **Badge** : Nouvelle fonctionnalité
- **Dates** : début 1er décembre (ou le jour de la publication de la 1.3.2), fin 15 janvier
- **Accès** : gratuit, sans achat
- **Lien profond** : `horsetrack://wrapped`
- **Images** : carte d'événement 1920 × 1080 et image de détail 1080 × 1920 — prendre
  `apps/mobile/assets/wrapped/cover.jpg` (détail) et un recadrage paysage de la même image (carte), sans texte
  ajouté (Apple refuse le texte dans ces visuels).
- L'événement doit être approuvé par Apple : le soumettre en même temps que la version 1.3.2.

## Captures d'écran

Ajouter **une** capture « Wrapped » en 2e position jusqu'au 15 janvier (puis la retirer) : l'écran « 142 séances
ensemble » du compte démo, légende « Ton année avec ton cheval, en story ». Ne pas toucher au reste de l'ordre
défini dans `fiche-app-store-1.3.0-optimisee.md` (un seul changement à la fois).

## Annonce (le jour de la sortie)

**Post Instagram (carrousel de 3 écrans du Wrapped du compte démo)**
> Ton année 2026 avec ton cheval est prête 🐴
> Séances, kilomètres, ton mois le plus actif, ta plus longue série et la photo de l'année, en story à partager.
> Gratuit dans Horsetrack, jusqu'au 15 janvier. Mets à jour l'app et touche « Ton année 2026 » sur l'Accueil.

**Story** : un écran du Wrapped + sticker lien vers l'App Store + « Montre-nous le tien, on repartage ».
Repartager les stories des utilisateurs qui identifient le compte : c'est la boucle d'acquisition.

## Checklist

1. 1.3.1 publiée.
2. Ton accord pour pousser `release/1.3.2` et lancer le build EAS (`eas build --platform ios --profile production --auto-submit`).
3. TestFlight : ouvrir le Wrapped depuis l'Accueil avec ton compte, avancer, reculer, partager un écran, vérifier
   le code de parrainage en bas de l'image, et l'écran budget (Premium) avec un compte gratuit.
   Puis : ouvrir `horsetrack://wrapped` dans Safari sur l'iPhone (le Wrapped de ton premier cheval doit s'ouvrir) ;
   la notification arrive le lendemain à 18 h si tu ne l'as pas encore ouvert — pour la voir, installe le build,
   ouvre l'Accueil SANS ouvrir le Wrapped, et attends 18 h le lendemain.
4. App Store Connect : version 1.3.2, nouveautés, notes, événement in-app, texte promotionnel, capture.
5. En janvier : retirer la capture et remettre le texte promotionnel ; la 1.4.0 garde le Wrapped jusqu'au 15/01.
