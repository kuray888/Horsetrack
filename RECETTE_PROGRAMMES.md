# Recette des programmes — 13 décembre 2026 (partielle)

Simulateur iPhone 17 Pro propre, build de développement, branche
`release/1.4.0-conversion`, compte de test `recette-conv-1213@example.com`
(créé à la main dans Supabase, gratuit). Le compte de ta compagne n'a pas été touché.

## Vérifié, conforme
- Onboarding du témoin : 7 étapes, l'état du cheval, tes jours (7 jours par défaut), l'objectif, les besoins, la première action, le résultat, le compte.
- Connexion par e-mail, reprise de l'onboarding, « Ton écurie 3 sur 3 ».
- Page 1 « Sa première semaine » : aucun prix, sortie gratuite visible, première séance offerte.
- Paywall (page 2) : annuel présélectionné, équivalent mensuel, « 3 mois offerts » calculé du store, frise d'essai avec dates, « Aucun paiement aujourd'hui » puis prix et date, renouvellement automatique, où annuler, Restaurer mes achats, Conditions d'utilisation, Politique de confidentialité, sortie gratuite.
- Onglet Coach : le programme conseillé suit l'objectif choisi (« Progresser : le plat »).
- Démarrage du programme : carte « Ton programme » avec la séance du jour, « Je n'ai que 20 min », frise de la semaine.

## À vérifier ou corriger
1. **Chiffres incohérents sur la fiche du programme.** Couverture : « 2 séances / sem. · 25 min / séance ». Réglages juste dessous : « 3 séances par semaine · 6 semaines ». Après le départ : « 0 sur 14 séances faites ». Les séances affichées durent 45 min. Trois nombres qui ne se recoupent pas.
2. **Aperçu `dev-block`** : « 1 sur 9 séances faites » avec la frise de la semaine vide et « semaine 3 : pas de séance à préparer ». Peut venir des données d'exemple ; à confirmer avec un vrai programme.
3. **Page 1 de l'onboarding** : la séance de Dressage déjà prévue lundi s'affiche avec l'icône du sommeil (repos) et « Déjà prévu ». L'icône ne correspond pas à une séance de travail.
4. **« Commencer la séance »** (carte « Ton programme ») : aucun écran ne s'est ouvert 5 secondes après le toucher, et la commande de test est restée bloquée environ 35 minutes. Pas reproduit ni confirmé : à essayer à la main.
5. **Inscription par e-mail en production** : Supabase renvoie « Error sending confirmation email » (500). À corriger avant la sortie si ce n'est pas propre à l'adresse `example.com`.

## Pas testé
Séance guidée de bout en bout, « Comment c'était ? », « Et {cheval}, après la séance ? », « Changer de jour », « Autres exercices », « Version manège », questionnaire « Créer son programme », brief IA Premium, cheval blessé (programme en pause), ajustement automatique, semaines suivantes en Premium.

## Corrigé depuis (13/12)
- **Chiffres du programme** (point 1) : la semaine de départ partielle n'écrase plus les séances (plafond de +10 % calculé depuis la 1re semaine pleine) et la couverture montre la semaine typique. Commit `9cf7299`, testé.
- **Icône de repos** (point 3) : « Déjà prévu » prend une icône de calendrier, un concours un trophée ; le sommeil reste pour le repos.
- **« Commencer la séance » depuis la fiche du programme** (point 4) : `guided-session` s'ouvrait derrière la feuille modale du programme (écran poussé sous une modale). Il est maintenant lui-même une modale. Cause très probable, **non revérifiée à l'écran** : à essayer sur iPhone (fiche du programme, « Commencer la séance » et « Suivre pas à pas » dans une semaine).
