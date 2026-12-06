# Horsetrack — rétention, revenus et croissance : où on en est, quoi faire ensuite

*29 novembre 2026. Pour : le fondateur. À relire avec les chiffres PostHog et RevenueCat en main.*

## En bref

1. **L'app a déjà presque toutes les mécaniques des meilleures apps d'abonnement** : paywall d'onboarding avec frise d'essai, offre annuelle par défaut, test A/B du paywall, relances plafonnées, offre de retour, parrainage, badges, série de semaines, widget, carte de séance à partager, bilan de l'année. Ajouter des mécaniques ne changera pas grand-chose tant que peu de gens arrivent dans l'app.
2. **Le goulot, c'est l'acquisition** (une douzaine d'avis App Store). La priorité de décembre : faire de chaque utilisateur un canal (Wrapped + code de parrainage, fait aujourd'hui), la fiche App Store et les avis.
3. **Le prix va bien** : 49,99 €/an au 1er janvier reste deux fois moins cher qu'Equilab (99,99 $/an). Ne pas raccourcir l'essai d'un mois sans test.
4. **Le « cheval vivant » vaut la peine, mais en 1.5.0**, après avoir mesuré l'effet de la série élargie et des badges illustrés (1.4.0). Les points et niveaux (« Fers ») contredisent un choix écrit dans le code : à trancher (voir § 6).
5. **Il me manque tes chiffres** : rétention J1/J7/J30, essai → payant, revenu par installation. Sans eux, toute priorité au-delà de janvier est une supposition.

## 1. Ce qui existe déjà (et que le prompt « cheval vivant » redemandait)

| Idée du prompt | État dans l'app |
|---|---|
| Wrapped de l'année | **Fait le 29/11** (release/1.3.2) : story de 10 écrans, partage en image, code de parrainage au pied. Gratuit, budget et comparaison en Premium. |
| Série hebdomadaire | Existait (séances seulement). **Élargie le 29/11** (branche feature/serie-hebdo) : soins, repos et souvenirs comptent. |
| Fer porte-bonheur | **Fait le 29/11** (même branche) : une semaine vide sauvée au plus toutes les 4 semaines, le même pour tous. |
| Badges | Existent : 14 badges (`horses/milestones.ts`), toast au déblocage. Les illustrations Higgsfield sont prêtes, l'intégration reste à faire (1.4.0). |
| Carte de séance à partager | Existe (`RideShareCard`, story et carré, code de parrainage). |
| Widget iPhone | Existe (`targets/horsetrack-widget`). L'humeur et la série peuvent s'y ajouter en 1.5.0. |
| Paywall après un moment positif | Existe en partie (paywall contextuel, relance plafonnée). |
| Rappel de fin d'essai | Fait (1.3.1) : 2 jours avant. |
| Offre de retour | Faite (code RETOUR3, win-back Apple jusqu'au 31/12). |
| Points « Fers », niveaux, garde-robe | Absents, **volontairement** : voir § 6. |
| Flamme partagée, défi du mois, classement | Absents. Flamme : bonne idée car elle s'appuie sur le partage qui existe déjà (demi-pension, coach) ; plutôt en 1.5.0. Classement : à éviter (vie privée, pression). |

## 2. Ce que disent les chiffres du marché

*Les chiffres viennent de résumés publiés par des tiers du rapport RevenueCat 2026 et d'éditeurs de paywalls (Adapty) ; je n'ai pas pu ouvrir le rapport lui-même. À vérifier avant de les citer.*

- **Santé & forme** : 37,7 % des essais deviennent payants (médiane), plus de 51,4 % pour le quart le meilleur. Installation → payant à 35 jours : 2,9 % (médiane), plus de 6,2 % pour les meilleurs. Les plans annuels font 60,6 % du revenu de la catégorie.
- **Durée d'essai** : toutes catégories confondues, les essais de 17 à 32 jours convertissent le mieux (42,5 % en médiane). Notre essai d'un mois est donc dans la bonne tranche. **Ne pas le raccourcir** sans test RevenueCat Experiments, et ce test prendrait des mois à notre volume.
- **Paywall « dur »** (pas d'accès sans payer) : convertit beaucoup plus, mais contredit notre modèle (sortie gratuite, 1 cheval gratuit). **Écarté.**
- **Annuel par défaut** : c'est déjà le cas dans l'app. Un cas publié montre que cacher le mensuel derrière « Voir toutes les formules » augmente l'annuel de 15 à 20 %. C'est une piste de test A/B, pas une décision.
- **Séries** : chez Duolingo, une mise sur la série a amélioré la rétention à J7 de 14 %, et l'apprenant avec une série de 7 revient 2,4 fois plus le lendemain. Pour un cheval, la série doit rester **hebdomadaire** : une série quotidienne pousserait à monter un cheval qui a besoin de repos.
- **Concurrent** : Equilab demande 12,99 $/mois ou 99,99 $/an (relevé de juillet 2026), avec un essai de 7 jours.
- **Marché français** : environ 625 000 licenciés FFE en 2025, dont plus de 80 % de cavalières ; un peu plus d'un million d'équidés.

## 3. Priorité 1 — l'acquisition (décembre–janvier)

1. **Le Wrapped comme canal** (fait) : chaque image partagée porte horsetrack.fr et le code de parrainage. À annoncer dès la sortie : post et story Instagram, e-mail aux comptes existants (« Ton année avec {cheval} est prête »).
2. **La fiche App Store** : nouvelles captures avec le Wrapped et la séance GPS, sous-titre et mots-clés (à faire avec le skill `aso`). C'est gratuit et ça joue sur toutes les installations.
3. **Les avis** : la demande d'avis existe (`reviewPromptLogic.ts`). Le meilleur moment est juste après le partage du Wrapped. À ajouter au tableau des relances, sans dépasser le plafond actuel.
4. **Le contenu court** : un réel par semaine sur le Wrapped, le carnet de santé et la sécurité en balade (skill `horsetrack-reels`, Metricool est connecté).
5. **Les prescripteurs** : centres équestres, pensions, coachs. Le partage gratuit en lecture seule (1 invité par cheval) fait entrer des cavaliers dans l'app : il faut mesurer combien d'invités créent ensuite leur propre cheval.

## 4. Priorité 2 — la rétention (1.4.0, janvier)

Déjà prêt, à faire valider à l'écran :
- l'onboarding v2 (besoins, puis « Voici le suivi de … ») ;
- la série élargie et le fer porte-bonheur (branche feature/serie-hebdo, testée mais **pas encore vue à l'écran** : il faut un compte connecté sur le simulateur) ;
- le Wrapped, jusqu'au 15 janvier.

À faire :
- **badges illustrés** : remplacer les icônes par les 12 dessins Higgsfield (une seule couleur, teintés par la palette), ajouter « 100 km », « 30 photos », « 52 semaines » et 3 à 5 badges secrets. « Carnet de santé à jour » demande d'abord une définition précise (à partir de `nextDue.ts`) ;
- **écran de déblocage** illustré (aujourd'hui : un toast) ;
- **e-mails de cycle de vie** (Resend est déjà branché côté API) : bienvenue, J3 « ajoute ton premier soin », veille de fin d'essai, retour à 14 jours. Ils comptent dans le plafond des relances.

## 5. Priorité 3 — le cheval vivant (1.5.0, février–mars)

Ordre conseillé, chaque étape mesurée avant la suivante :
1. **Humeurs fixes** sur l'Accueil (4 illustrations déjà générées), pilotées par l'activité de la semaine, jamais tristes ;
2. **Widget** avec l'humeur et la série (le widget existe déjà) ;
3. **Flamme partagée** entre les personnes d'un même cheval (le partage existe) ;
4. **Défi du mois** simple, avec un badge ;
5. **Création du cheval** (robe, marques) et animations, seulement avec un fichier Rive fait par un animateur.

## 6. Décisions à prendre

1. **Points et niveaux (« Fers »)** : le code dit explicitement « pas de points ni de niveau gagnés en utilisant l'app : on récompenserait la saisie plutôt que l'équitation ». **Ma recommandation : ne pas en faire pour l'instant.** La série, les badges et l'humeur du cheval donnent la même envie de revenir sans pousser à saisir pour rien. À rouvrir si la rétention J30 stagne après la 1.4.0.
2. **Fer porte-bonheur pour Premium** : le prompt prévoyait 3 par mois en Premium contre 1 en gratuit. J'ai mis **le même pour tous** : sinon, un abonné qui arrête perdrait une partie de sa série (contraire à « rien ne se perd »), et Premium servirait à réparer une série, ce que ta propre règle interdit.
3. **Cacher le mensuel** derrière « Voir toutes les formules » : un test A/B possible en 1.4.0 (déclaré éteint, puis allumé).

## 7. Les chiffres à me donner

Depuis PostHog et RevenueCat, sur les 30 derniers jours :
- installations, comptes créés, `onboarding_completed` ;
- rétention J1, J7, J30 (sur `app_opened`) ;
- `paywall_viewed` → `purchase_completed`, par placement et par variante du test `paywall_layout` ;
- essais démarrés, essais convertis, résiliations ;
- MRR, nombre d'abonnés, part annuel/mensuel.

## Sources

- [RevenueCat — State of Subscription Apps 2026](https://www.revenuecat.com/state-of-subscription-apps)
- [Sahha — Health and Fitness App Conversion Benchmarks 2026](https://sahha.ai/blog/health-app-monetization-first-month/)
- [RevenueCat — How long should your free trial be?](https://www.revenuecat.com/blog/growth/free-trial-length)
- [Rocketship — Adapty benchmark for fitness apps](https://www.rocketshiphq.com/paywall-optimization-fitness-apps/)
- [Adapty — State of Paywalls 2026](https://adapty.io/state-of-paywalls/report/)
- [RevenueCat — Blinkist-style paywall](https://www.revenuecat.com/blog/engineering/how-to-build-a-blinkist-style-paywall-using-revenuecat-webhooks-and-zapier)
- [RevenueCat — 8 paywall test ideas](https://revenuecat.com/blog/app-paywalls-maximize-revenue)
- [Duolingo — Improving the streak](https://blog.duolingo.com/improving-the-streak)
- [Lenny's Newsletter — How Duolingo reignited user growth](https://www.lennysnewsletter.com/i/104096876/the-streak-vector)
- [App Pricing Lab — Equilab prices](https://apppricinglab.com/iap/apple/1133163586)
- FFE — documents 2025 citant 625 000 licenciés : [17211](https://www.ffe.com/media/17211/download), [17214](https://www.ffe.com/media/17214/download)
