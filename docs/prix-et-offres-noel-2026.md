# Prix, promo de Noël, offre de retour, cadeaux — guide de configuration

Rédigé le 28/11/2026 pour un lancement le lundi 30/11. Tout ce qui suit se
règle **à distance** (App Store Connect, RevenueCat, /admin de l'API) et
fonctionne avec la **1.3.0 en ligne** (comme avec la 1.2.0), sauf mention
« nouvelle version ».

**Décisions du 28/11** : calendrier A (prix inchangés en décembre, 6,99 € /
49,99 € pour les nouveaux abonnés à partir du 1/1/2027), cartes cadeaux
**offertes** (codes « Jours de Premium »), rappel de fin d'essai 2 jours
avant (1.3.1).

## Ce que l'app fait aujourd'hui (et pourquoi c'est important)

- L'app (1.2.0 et 1.3.0) lit `offerings.current` de RevenueCat et prend les packages
  `grand_prix_monthly` et `grand_prix_annual`. Changer de produits ou
  d'offering à distance fonctionne donc sans mise à jour.
- Elle affiche le prix du store (`product.price`) et ne reconnaît que les
  **essais gratuits** (`introPrice.price === 0`). Une offre d'introduction
  **payante** (24,99 € la 1re année) n'est pas lue : le paywall afficherait
  « 49,99 €/an » alors qu'Apple facturerait 24,99 €, et l'essai disparaîtrait
  de l'annuel. **Ne pas utiliser l'offre d'introduction pour la promo de Noël
  tant que l'app ne sait pas l'afficher.**
- Le paywall du Profil et des verrous (pas celui de l'onboarding) contient
  déjà le champ « code promo ». Un code de type « Remise sur l'abonnement »
  créé dans /admin ouvre la feuille officielle d'Apple, qui affiche le vrai
  prix remisé et facture. C'est le canal de la promo de Noël.
- L'offre de retour existe déjà : la carte `WinbackCard` de l'Accueil
  demande au serveur une offre de la campagne `retour` et l'affiche aux
  comptes redevenus gratuits.

## 0. Avant tout : le droit français des réductions de prix

Article L112-1-1 du Code de la consommation (directive « Omnibus ») : toute
annonce de réduction doit se calculer par rapport au **prix le plus bas
pratiqué dans les 30 jours précédents**. Si le prix passe à 49,99 € lundi et
que la promo démarre lundi, le prix de référence reste **39,99 €** :
24,99 € = −37 %, pas −50 %. Un « 49,99 € barré » ou un « −50 % » serait
une annonce trompeuse (et CLAUDE.md l'interdit aussi : « prix barré jamais
pratiqué »).
Sources : [DGCCRF, annonces de réduction de prix](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/annonces-de-reduction-de-prix-ce-que-vous-devez-savoir).
Ce n'est pas un avis juridique : en cas de doute, demande à un juriste.

Deux calendriers possibles :

| | A — recommandé | B — ta demande initiale |
|---|---|---|
| 30/11 → 31/12 | Prix inchangés (3,99 € / 39,99 €). Promo : **24,99 € la 1re année au lieu de 39,99 € (−37 %)** | Nouveaux prix 6,99 € / 49,99 €. Promo : **« 24,99 € la première année, puis 49,99 €/an »**, sans pourcentage ni prix barré |
| 1/1/2027 | Nouveaux prix 6,99 € / 49,99 € pour les nouveaux abonnés | — |
| Argument d'urgence | Vrai et vérifiable : « le prix passe à 49,99 € le 1er janvier » | Seulement la date de fin de l'offre |
| Mesure | Effet de la promo et effet du prix mesurés séparément | Prix et promo changent le même jour : impossible de savoir lequel agit |

Dans le cas A, la promo la plus forte tombe en décembre, au meilleur moment
pour les cadeaux, et le changement de prix arrive ensuite sans brouiller la
mesure. Le test A/B `paywall_layout` de la 1.3.0 reste aussi lisible.

## 1. Monter les prix pour les nouveaux abonnés (à distance, sans review)

**Option recommandée : changer le prix des produits existants** en gardant
l'ancien prix pour les abonnés actuels. Pas de nouveau produit, pas de
review, pas de changement d'offering, et rien côté serveur (qui ne regarde
que l'entitlement `grand_prix`).

App Store Connect → **Apps** → Horsetrack → **Monétisation › Abonnements** →
le groupe Premium → produit **annuel** :

1. Section **Prix de l'abonnement** → **Modifier le prix de l'abonnement**
   (icône + ou « Ajouter un changement de prix »).
2. Pays de référence : **France**, prix **49,99 €**. Laisse Apple calculer
   les autres pays, ou ajuste ceux qui comptent (Belgique, Suisse,
   Canada…).
3. **Date de début** : 1/1/2027 (calendrier A) ou 30/11 (calendrier B).
4. Choisis **« Conserver le prix actuel pour les abonnés existants »**.
   Ne choisis pas l'autre option, qui augmenterait les abonnés actuels.
5. Confirme. Recommence avec le produit **mensuel** : **6,99 €**.

L'essai d'1 mois (offre d'introduction) reste attaché aux produits : rien à
refaire. Vérifie dans **Offres d'introduction** qu'il est actif dans tous
les pays.

Pourquoi pas de nouveaux produits ? Ils obligent à les faire passer en
review (risqué d'ici lundi) et à les rattacher à l'entitlement `grand_prix`
dans RevenueCat. Il faudrait aussi des identifiants contenant `monthly` et
`annual` : l'app et le serveur en déduisent la formule, et sinon un vrai
abonné passerait pour un essai offert. Leur seul avantage est un test de prix
RevenueCat Experiments (ancien contre nouveau prix). Avec ~4 achats par mois,
un tel test ne donnerait rien de lisible avant des mois.

Le même jour que le changement de prix, il faut mettre à jour (je le fais
dans un commit à part quand tu me donnes la date) :
- `apps/web/src/content/site.ts` (prix du site) ;
- `apps/api/src/lib/adminRevenue.ts` (estimation du revenu dans /admin) ;
- la fiche App Store (`docs/fiche-app-store-1.3.0-optimisee.md`, texte
  « essai gratuit d'1 mois, puis … ») ;
- `FALLBACK_PRICE` et `DEV_OFFER` (développement seulement, jamais montrés
  aux vrais clients).

À savoir : l'annuel ramené au mois s'affichera **4,16 €** (l'app arrondit au
centime inférieur pour ne jamais sous-estimer le prix), et l'économie
« −40 % » (49,99 / 83,88).

## 2. Promo de Noël : essai gratuit ET remise, quelle méthode ?

Les contraintes d'Apple :
- **Offre d'introduction** : une seule en cours par pays (plus une
  programmée pour après), et chaque personne n'y a droit qu'une fois par
  groupe d'abonnements. L'essai d'1 mois et « −X % la 1re année » ne peuvent
  pas être deux offres d'introduction actives en même temps.
- **Codes d'offre** : gratuit, paiement à l'usage ou paiement initial ;
  ciblent les nouveaux, les actuels et/ou les anciens abonnés du groupe. Si
  le produit a un essai, tu peux choisir que le client **profite d'abord de
  l'essai, puis passe à l'offre du code**. Essai + remise devient donc
  possible pour un nouveau client.
- **Offres promotionnelles** : réservées aux abonnés actuels ou anciens, et
  il faudrait du code de signature (nouvelle version). Inutiles ici.

| Méthode | Avantages | Inconvénients | Nouvelle version ? |
|---|---|---|---|
| **Code d'offre (recommandé)** | Marche avec la 1.2.0 ; feuille Apple = vrai prix ; essai + remise possible ; vise aussi les anciens essais | Le client doit saisir le code (paywall ouvert depuis le Profil ou un verrou, ou lien de rédemption) ; pas visible sur le paywall de l'onboarding | Non |
| Offre d'introduction payante programmée 30/11 → 31/12 | Automatique pour tout nouveau client | Mal affichée par l'app actuelle ; remplace l'essai ; pas pour ceux qui ont déjà eu l'essai | Oui, pour l'afficher |
| Produit annuel « promo » à part (offering `noel`) | Paywall dédié possible | Review du nouveau produit (lundi compromis) ; intro unique par groupe ; affichage du prix d'intro manquant | Oui |

### Pas à pas : le code d'offre « NOEL »

App Store Connect → Abonnements → groupe Premium → produit **annuel** →
section **Codes d'offre** → **Créer** (ou « + ») :

1. **Nom de référence** : `Noël 2026 — 1re année remisée`.
2. **Éligibilité** : coche **Nouveaux abonnés** et **Abonnés expirés**.
   Ne coche pas « Abonnés actuels » : un mensuel actuel pourrait sinon
   payer 24,99 € la 1re année d'annuel. À toi de voir si tu veux leur faire
   ce cadeau.
3. **Offre d'introduction** : **Oui** (l'essai d'abord, puis l'offre du
   code). Attention : ce choix ne se modifie plus après création.
4. **Type** : **Paiement initial** · **Durée : 1 an** · **Prix : 24,99 €**
   (France ; vérifie les autres pays).
5. Enregistre, puis dans l'offre → **Codes personnalisés** → **Créer** :
   code `NOEL`, nombre d'utilisations max (ex. 1 000), **date d'expiration
   31/12/2026**. Les codes d'offre ne peuvent pas être modifiés : en cas
   d'erreur, crée-en un autre.

Puis /admin de l'API → **Créer un code** :
- Type : **Remise sur l'abonnement** · Code : `NOEL` · Code d'offre App
  Store : vide (identique) · Remise : Montant, `1500` (−15,00 €, pour le
  suivi) ou Pourcentage `37` ;
- Début 30/11, Fin 31/12 · Réservé à : Tous les comptes · Campagne :
  `noel-2026` ;
- Utilisations max : **laisse vide** ou mets un grand nombre. Le compteur de
  /admin compte les comptes qui ont ouvert la feuille Apple (une fois par
  compte, rouvrir ne recompte pas), pas les achats ; les achats se lisent
  dans RevenueCat ;
- Message : « 24,99 € la première année au lieu de 39,99 €, après ton mois
  gratuit » (calendrier A) ou « 24,99 € la première année, puis 49,99 €/an »
  (B).

Comment le client l'utilise (1.2.0 et 1.3.0) : Profil → Premium (le paywall s'ouvre)
→ « Tu as un code promo ? » → `NOEL` → feuille Apple avec le vrai prix. Hors de l'app : le lien
`https://apps.apple.com/redeem?ctx=offercodes&id=<identifiant de l'app>&code=NOEL`
(dans tes posts, sur le site, dans les e-mails).

À diffuser : réseaux sociaux (Metricool), site, e-mail aux comptes gratuits
inscrits. Avec la 1.3.1, le paywall affichera la promo lui-même (voir § 5).

## 3. Offre de retour (à distance)

Deux mécanismes, complémentaires :

**a. Offre de reconquête Apple (« win-back »)**, gérée par Apple :
App Store Connect → produit **mensuel** (puis annuel si tu veux) → **Offres
de reconquête** → **Créer** :
- Type **Paiement à l'usage**, **3 mois**, prix ≈ moitié du prix mensuel
  pratiqué au moment où l'offre tourne (1,99 € si le mensuel est encore à
  3,99 €) ;
- Éligibilité : abonnement payé au moins **1 mois**, terminé depuis
  **1 à 24 mois**, délai entre deux offres : 6 mois ;
- Coche **Promouvoir** pour qu'elle apparaisse aussi sur la fiche App
  Store.

Apple la montre d'elle-même dans les réglages d'abonnement (iOS 14.3 et
plus), sur la fiche App Store et dans une feuille dans l'app (iOS 18 et
plus) — sans rien coder. Elle ne vise que les clients **qui ont payé** : un
essai jamais converti n'y a pas droit. Il faut aussi la clé d'achat intégré
(StoreKit 2) chargée dans RevenueCat (Project settings → Apps → App Store →
In-App Purchase Key) pour que RevenueCat la comptabilise.

**b. Code « retour » (déjà codé)**, qui couvre aussi les essais non
convertis :
- App Store Connect → produit mensuel → **Codes d'offre** → éligibilité
  **Abonnés expirés** (et Nouveaux si tu veux viser les essais non
  convertis : un essai fini compte comme « expiré » chez Apple) →
  **Paiement à l'usage**, 3 mois, −50 % → code personnalisé `RETOUR3`.
- /admin → Remise sur l'abonnement · `RETOUR3` · Réservé à **Anciens
  abonnés** · Campagne **`retour`** (ce mot exact déclenche la carte de
  l'Accueil) · message « 3 mois à moitié prix pour revenir ».

La carte s'affiche alors toute seule aux comptes redevenus gratuits (14 jours
de silence si on la ferme). Événements : `winback_offer_viewed`,
`winback_offer_tapped`.

## 4. Cartes cadeaux

Apple ne vend pas d'abonnements à offrir. Trois possibilités :

| | Comment | Pour qui | Version |
|---|---|---|---|
| **Code « Jours de Premium » (déjà en place)** | /admin → Jours de Premium offerts → ex. `CADEAU-XXXX`, 365 jours, 1 utilisation | Premium sans paiement ni renouvellement : idéal à offrir | Aucune |
| Code d'offre Apple « Gratuit » (codes à usage unique) | App Store Connect → Codes d'offre → Gratuit, 1 à 12 mois → codes à usage unique (valables 6 mois max) | Le bénéficiaire saisit un moyen de paiement ; l'abonnement **se renouvelle au plein tarif** ensuite, sauf résiliation | Aucune |
| Carte cadeau **vendue** (un client paie pour offrir) | Achat intégré « 1 an à offrir » dans l'app, puis génération d'un code « Jours de Premium » par le serveur | Vente réelle | **Oui (1.4.0)**. Vendre ces codes hors de l'App Store (Stripe, site) risque d'enfreindre la règle 3.1.1 d'Apple |

→ Question ouverte pour toi : cadeaux **offerts** (partenaires, concours,
clubs) ou cadeaux **vendus** à tes utilisateurs ?

## 5. Offerings RevenueCat et bascule à distance

Avec la 1.3.0, une seule offering suffit (prix et promo passent par App
Store Connect et les codes). La **1.3.1** lit les métadonnées de l'offering
courante :

- `standard` (courante) : packages `grand_prix_monthly` / `grand_prix_annual`.
- `noel-2026` : **les mêmes deux packages, mêmes identifiants** (sinon le
  paywall affiche « Offre indisponible »), plus des **métadonnées**
  (RevenueCat → Product catalog → Offerings → `noel-2026` → Metadata) :
  `{"theme":"noel","promo_code":"NOEL","ends_at":"2026-12-31T23:59:00+01:00","currency":"EUR","promo_price":24.99,"reference_price":39.99,"trial_first":true}`
  - `promo_code` : le code créé dans /admin et App Store Connect ;
  - `ends_at` : la vraie fin. Le bandeau disparaît à cette heure sur le
    téléphone, même si tu oublies de rebasculer ;
  - `currency`, `promo_price`, `reference_price` : les montants ne sont
    affichés (« 24,99 € la première année au lieu de 39,99 € ») que si le
    prix annuel du store est exactement `reference_price` dans cette devise.
    Ailleurs (Suisse, États-Unis, TestFlight en $), le bandeau s'affiche
    sans montant et l'offre de fermeture de l'onboarding ne s'affiche pas.
    `reference_price` doit être le prix le plus bas des 30 derniers jours ;
  - `trial_first` : mets `true` **seulement** si le code d'offre `NOEL` a été
    créé avec « Offre d'introduction : Oui » (§ 2, étape 3). L'app ne peut
    pas lire ce réglage : sans `true`, l'écran de l'offre n'annonce aucun
    essai et dit « payés aujourd'hui ».
- Ce que fait la 1.3.1 : un bandeau « Offre de Noël » sur le paywall (avec
  « Plus que N jours » la dernière semaine), qui ouvre un écran de l'offre
  avec toutes ses conditions ; et, une seule fois, ce même écran juste après
  l'onboarding si la personne choisit la version gratuite.
- `retour` : même principe pour un paywall dédié aux anciens abonnés (plus
  tard).

Bascule : **Offerings → ⋯ → Make current** (immédiat). Ou automatique avec
**Targeting** (plan Pro de RevenueCat) : règle « Noël », statut
**Scheduled**, début 30/11 00:00, fin 31/12 23:59 (heures **UTC** : 31/12
22:59 UTC = 23:59 à Paris), condition « Store country = France » si tu veux
limiter. La doc ne dit pas clairement ce qui se passe à l'heure de fin : le
1/1, vérifie que l'offering courante est bien revenue à `standard`.

Les métadonnées et le Targeting n'ont d'effet que sur les versions de l'app
qui les lisent (1.3.1 et plus). La 1.2.0 et la 1.3.0 les ignorent sans
dommage.

## 6. Tests A/B et indicateurs

- **Interface** (ancien paywall contre nouveau) : par `EXPERIMENTS` /
  `variant()` dans l'app (règle du projet), mesuré dans PostHog. C'est déjà
  le cas de `paywall_layout` en 1.3.0.
- **Prix** : RevenueCat → **Experiments** → New experiment → offering A
  (témoin) contre offering B (autres produits) → répartition 50/50 →
  nouveaux clients seulement. Indicateurs : taux d'essai, essai → payant,
  **revenu réalisé par client** sur 14 et 30 jours, remboursements.
- Réalisme : ~290 nouveaux comptes et ~4 achats par mois. Aucun test ne sera
  significatif avant le 31/12. Un seul test à la fois, et pas pendant qu'on
  change prix et promo.

## Récapitulatif : à distance ou nouvelle version ?

| Action | À distance | Nouvelle version |
|---|---|---|
| Nouveaux prix (garder l'ancien pour les abonnés) | ✅ App Store Connect | |
| Promo Noël par code `NOEL` | ✅ App Store Connect + /admin | |
| Promo Noël visible sur le paywall (bandeau, jours restants) | | 1.3.1 |
| Offre de retour Apple (win-back) | ✅ App Store Connect | |
| Offre de retour dans l'app (carte Accueil) | ✅ /admin, campagne `retour` | |
| Cadeaux offerts (jours de Premium) | ✅ /admin | |
| Cadeaux vendus | | 1.4.0 + review de l'achat intégré |
| Basculer d'offering | ✅ RevenueCat | métadonnées lues en 1.3.1 |
| Test de prix | ✅ RevenueCat Experiments | |

## Tester avec un compte sandbox (iPhone, build TestFlight)

1. Réglages → App Store → **Compte sandbox** → compte de test **neuf**
   (l'essai ne s'obtient qu'une fois par compte et par groupe).
2. Profil → Premium → « Tu as un code promo ? » → `NOEL` → la feuille Apple doit montrer l'essai
   d'1 mois puis 24,99 € (prix US sur TestFlight : normal, cf. mémoire).
3. Sandbox : 1 mois = 5 minutes. Vérifie dans RevenueCat (Customers) le
   passage essai → offre.
4. Offre de retour : dans App Store Connect → Sandbox → testeur → résilie
   l'abonnement, attends l'expiration, relance l'app → carte de l'Accueil.

Sources : [codes d'offre](https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-subscription-offer-codes/),
[offres d'introduction](https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-introductory-offers-for-auto-renewable-subscriptions/),
[offres de reconquête](https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-win-back-offers/),
[prix des abonnements](https://developer.apple.com/help/app-store-connect/manage-subscriptions/manage-pricing-for-auto-renewable-subscriptions/),
[RevenueCat Targeting](https://www.revenuecat.com/docs/tools/targeting),
[métadonnées d'offering](https://www.revenuecat.com/docs/tools/offering-metadata),
[win-back dans RevenueCat](https://www.revenuecat.com/docs/subscription-guidance/subscription-offers/ios-subscription-offers).

## Version 1.3.1 : soumission et notes pour la review

Soumettre tôt : la review d'Apple ralentit entre le 23 et le 27/12, et le
bandeau n'a de valeur que jusqu'au 31/12.

Note à ajouter pour l'App Review (en anglais) :

> Version 1.3.1 adds a limited-time offer screen. When the current
> RevenueCat offering carries a promotion (until December 31), the paywall
> shows a banner that opens a screen with the full terms (first-year price,
> renewal price, automatic renewal, how to cancel). Its button validates the
> code NOEL on our server, then opens Apple's offer code redemption sheet,
> which shows the price and handles the purchase. The demo account already
> has Premium, so the banner does not appear for it; it is visible to a new
> free account in France.

