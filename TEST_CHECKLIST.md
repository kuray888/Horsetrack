# TEST_CHECKLIST — à faire toi-même sur iPhone avant de soumettre

Utilise un compte de test (pas le compte démo ni celui de ta compagne) et un
build EAS de la branche `release/1.4.0-conversion`.

## 1. Achat et restauration (sandbox)
- [ ] Paywall : l'annuel est présélectionné, avec « soit X/mois » et le % d'économie, tirés du store.
- [ ] Prix, durée de l'essai, date du premier paiement, renouvellement automatique et où annuler : lisibles près du bouton.
- [ ] Acheter l'annuel avec l'essai : bienvenue Premium. Dans PostHog, `purchase_completed` arrive avec `status = trialing`.
- [ ] Désinstaller, réinstaller, « Restaurer mes achats » (paywall ET Profil) : Premium revient.
- [ ] « Terms of Use » et « Privacy Policy » s'ouvrent depuis le paywall et le Profil.
- [ ] Fermer le paywall : le bouton est visible tout de suite, la sortie gratuite aussi.

## 2. Onboarding complet (parcours actuel, témoin)
- [ ] Discipline, cheval, robe, état, jours, objectif, besoins, première action, rappels, résultat, compte, plan, paywall.
- [ ] Connexion avec Apple en un toucher, puis avec Google ; Apple est proposé dès que Google l'est.
- [ ] iPhone SE : aucun prix caché sans défiler.
- [ ] Thème sombre et anglais.

## 3. Parcours court (seulement si tu l'allumes)
- [ ] Mettre `onboarding_short` à `enabled: true` en local, relancer : plus de robe ni de « Qu'est-ce que tu veux suivre ? ».
- [ ] Depuis l'état « blessé » et « au repos » : on arrive bien à la première action.
- [ ] La première action et le paywall restent cohérents sans besoins choisis.
- [ ] Remettre `enabled: false` avant le build si le test n'est pas décidé.

## 4. Relances de l'essai
- [ ] Notifications autorisées, essai démarré : trois notifications programmées à J+1, J+3, J+5 (18 h). Astuce : avancer la date de l'iPhone.
- [ ] Utiliser une fonction Premium (ex. un rappel) : les relances restantes sont annulées.
- [ ] Notifications refusées : aucune relance d'activation.
- [ ] Rappel de fin d'essai toujours reçu 2 jours avant.

## 5. Programmes (21 commits de `ux/programmes`, jamais testés)
- [ ] Choisir un programme, commencer : « Ton programme » en tête de l'Accueil et de l'onglet Coach.
- [ ] Gratuit : semaine 1 complète du premier programme ; le reste en Premium (paywall seulement au toucher).
- [ ] Séance guidée de bout en bout, puis « Comment c'était ? » (Facile / Bien / Dur) et « Et {cheval}, après la séance ? ».
- [ ] « Je n'ai que 20 min », « Changer de jour », « Autres exercices », « Version manège ».
- [ ] Cheval blessé : le programme est en pause, aucun bouton de séance.
- [ ] Questionnaire « Créer son programme en quelques questions ».
- [ ] Brief IA Premium (« But écrit avec tes mots ») de bout en bout.

## 6. Général
- [ ] Hors ligne : rien ne plante, les écrans vides disent quoi faire.
- [ ] VoiceOver et texte agrandi sur le paywall et l'Accueil.
- [ ] Suppression du compte depuis Profil > Compte.

## 0. Compte de recette
- Le créer dans Supabase > Authentication > Add user, case « Auto Confirm » cochée. Jamais une adresse `@example.com` à l'inscription dans l'app : ce domaine ne reçoit pas de courrier, et Supabase répond « Error sending confirmation email » (500). Ce n'est pas une panne de production : les vraies adresses reçoivent leur e-mail.
- Ni le compte démo, ni le compte de ta compagne.

## 7. Dernière passe (branche `amelioration/finale`)
- [ ] « Créer son programme » : « Où montes-tu …, et avec quoi ? » ; rien n'est coché au départ ; la taille n'apparaît qu'avec carrière ou manège.
- [ ] Seulement « Rond de longe » : le programme ne propose que travail à pied et récupération.
- [ ] Décocher « Cavalettis » : plus aucun exercice de cavalettis, même dans un programme déjà commencé.
- [ ] Faire toutes les séances d'une semaine de programme : la récompense dit « Semaine 1 du programme : faite ».
- [ ] « + » → « Soin » : « Soin · Nouveau soin · Type de soin ».
- [ ] « Je n'ai que 20 min » : les minutes écrites dans les exercices suivent le minuteur.
- [ ] Commencer un programme un dimanche, semaine suivante déjà remplie : la semaine 1 n'est pas vide.
