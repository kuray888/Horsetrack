# Publication Android (Google Play) — préparée le 2026-11-22

Première publication Android, version 1.3.0, package `com.horsetrack.app`.

## État du code

- Prébuild Android vérifié (`expo prebuild --platform android`) : passe.
- Permissions : position précise (`ACCESS_FINE_LOCATION`, qui était bloquée par erreur), position approximative, service de premier plan « position » (séance GPS écran verrouillé), calendrier, biométrie, caméra/photos. Bloquées : micro, superposition d'écran, stockage externe.
- Position en arrière-plan Android : désactivée (`isAndroidBackgroundLocationEnabled: false`) → pas de revue « localisation en arrière-plan » chez Google, mais la déclaration du service de premier plan reste demandée.
- Pas de fond de carte sur Android (décision d'origine, `mapViewLogic.ts`) : le tracé coloré s'affiche seul. Évite la clé Google Maps et sa facturation.
- Connexion : e-mail + mot de passe. Apple n'existe pas sur Android. Google s'affiche si `EXPO_PUBLIC_GOOGLE_AUTH=1` (fournisseur Google à activer dans Supabase, adresse de retour `horsetrack://auth-callback`).
- Widget : iOS seulement. Abonnements : lien « gérer » vers Google Play déjà géré (`revenuecat.ts`).

## À fournir (rien de tout ça n'est dans le dépôt)

1. Compte développeur Google Play (25 $, vérification d'identité). Compte personnel récent : test fermé de ~12 testeurs pendant 14 jours avant la production.
2. `google-services.json` (Firebase, app Android `com.horsetrack.app`) dans `apps/mobile/`, puis ajouter `"googleServicesFile": "./google-services.json"` dans `android` d'`app.json`. Sans lui : rappels locaux OK, notifications push (planning, partages) absentes. Clé FCM v1 à déposer dans les identifiants EAS.
3. Clé RevenueCat Android `goog_…` à la place de `test_…` (`eas.json`, 3 profils), après avoir ajouté l'app Android dans RevenueCat et lié la Play Console (compte de service).
4. Abonnements Premium créés dans la Play Console, mêmes formules que sur iOS, rattachés à l'entitlement `grand_prix`.
5. `google-play-service-account.json` (ignoré par git) pour `eas submit`.

## Build

```
cd apps/mobile
npx eas-cli build --platform android --profile production
```
EAS crée et garde la clé de signature. Le premier `.aab` se dépose à la main dans la Play Console (Test interne) ; ensuite `eas submit --platform android`.

## Fiche Google Play (à coller)

Titre (≤ 30) : `Horsetrack : suivi du cheval`
Description courte (≤ 80) : `Soins, séances GPS, concours et planning de ton cheval, au même endroit.`
Description longue : reprendre la description FR de `fiche-app-store-1.3.0-optimisee.md` en retirant les mentions iPhone, Apple, widget et carte (non disponibles sur Android), sans avis ni chiffres inventés.
Catégorie : Style de vie (ou Sports). Public : 13 ans et plus. Contient des achats intégrés : oui. Publicités : non.

## Formulaires de la Play Console

- Confidentialité : URL de la page `/confidentialite` de l'API. Suppression du compte : dans l'app (Profil > Compte) ET une URL web exigée par Google.
- Sécurité des données : e-mail, position précise (séance GPS, météo), photos, données de santé du cheval (pas de la personne), identifiants d'appareil (PostHog, Sentry), achats. Chiffré en transit : oui. Suppression possible : oui.
- Position : service de premier plan « location » pour enregistrer la séance GPS ; prévoir une courte vidéo de démonstration.
- Classification du contenu et public cible : questionnaires à remplir.
- Visuels : icône 512×512, bannière 1024×500, 2 à 8 captures Android (à faire sur un appareil ou émulateur Android).
