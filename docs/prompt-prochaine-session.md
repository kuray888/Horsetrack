# Prompt de la prochaine session (à coller tel quel)

Projet Horsetrack (monorepo ~/Developer/Horsetrack-reconcile : apps/mobile Expo, apps/api Next.js, apps/web site vitrine, packages/db Prisma/Supabase). Objectif de la session : **préparer la 1.4.0, centrée sur la rétention**. Lis d'abord CLAUDE.md, la mémoire du projet (MEMORY.md et les fichiers liés : refonte-indigo-lin, cheval-vivant-direction-neo, wrapped-et-cheval-vivant, paywall-v2-1-3-2), docs/plan-retention-revenus-2027.md, Design/prompt-ecran-bilan-semaine.md, puis `git log --oneline -15` sur `refonte/indigo-lin`.

Je travaille en autonomie : avance sans me redemander, prends les meilleurs choix par défaut, teste toi-même (vitest, tsc, eslint, simulateur iOS), et ne m'interromps que pour une décision vraiment à moi (prix, juridique, données personnelles, actions dans Apple / Google / Supabase / Vercel / RevenueCat). Ne pousse et ne fusionne rien sur `main` sans ma demande.

## Où on en est (04/12/2026)

- **iOS 1.3.2 (build 55) envoyée en examen App Store le 03/12**, depuis `refonte/indigo-lin` (refonte Indigo Lin, paywall v2, Wrapped, promo de Noël). Ne rien changer à ce build ni aux métadonnées tant qu'Apple n'a pas répondu. Si Apple refuse : je te colle le message, tu corriges la cause, build 56.
- **Android 1.3.2 en cours de publication** (compte Play d'ORGANISATION, donc pas de test fermé obligatoire). App créée (`com.horsetrack.app`), fiche FR et sécurité des données remplies (prompt : docs/prompt-chrome-play-console.md). Build EAS versionCode 4 terminé (`.aab` : https://expo.dev/artifacts/eas/dwKpkQHc-F6h8dMaDxvkJqYYUuh2gAUrAJRRD6aw6yU.aab), avec la clé RevenueCat de TEST : aucun achat possible. Reste : je dépose ce .aab en test interne, je crée les abonnements Play, je relie RevenueCat et te donne la clé `goog_…` ; toi : la mettre dans `eas.json` (3 profils), refaire le build, préparer icône 512, bannière 1024×500 et captures Android (cadre neutre, sans widget ni carte ni Apple). AD_ID bloqué (commit 20b72bd).
- Après l'approbation iOS : Sentry (DSN à me demander), suivi PostHog `paywall_viewed` → `purchase_completed` avec `paywall_version: "v2"`, en janvier retirer la capture Wrapped et le texte promo de Noël (fin de l'événement le 15/01).

## La 1.4.0 : ce qu'on a décidé de construire (dans cet ordre)

Base : créer `release/1.4.0` à partir de `refonte/indigo-lin` (ce qui est parti en 1.3.2). L'ancienne branche `release/1.4.0` et `feature/retention-1-4-0` sont plus anciennes : compare avant d'en reprendre quoi que ce soit, ne les fusionne pas à l'aveugle.

1. **Souvenirs « Il y a un an… » rallumés seuls** : aujourd'hui derrière `LIVING_HORSE_ENABLED` (éteint) avec le cheval vivant et les bravos. Leur donner leur propre interrupteur, allumé. Petit, sans risque.
2. **« La semaine de {cheval} »**, qui remplace la jauge « Ta journée avec … » (retirée en 1.3.2) ET la carte du cheval vivant. Pourquoi les deux ont échoué : la jauge repartait à 0 % chaque matin (une jauge qui baisse, contraire à nos règles), elle était quotidienne alors que la série est hebdomadaire, et sa formule était cachée (40/30/30) ; le cheval vivant n'avait qu'une pose par robe et une humeur en texte, liée à des règles invisibles.
   - Une carte sur l'Accueil, du lundi au dimanche, **sans pourcentage** : 3 besoins concrets, chacun avec son bouton quand il est vide. **Bouger** (séances ou repos atteignant l'objectif hebdo réglé par l'utilisateur, ex. 3), **Soigner** (rien d'en retard dans les soins, ou un soin prévu), **Un moment à deux** (un souvenir ou une photo dans la semaine).
   - Le cheval réagit : calme → content → rayonnant quand les 3 sont remplis. Rien ne baisse pendant la semaine ; le lundi, la semaine finie devient un tampon dans le Carnet de vie (alimente série et badges). Repos = séance, jamais culpabilisant.
   - Visuel : **ma recommandation était la vraie photo du cheval** (pastilles autour), le dessin bleu nuit seulement sans photo et pour le widget. **Décision encore à me demander** en début de session si je ne l'ai pas donnée.
   - Livrée en test A/B (`EXPERIMENTS`, témoin = Accueil actuel, livré `enabled: false`), avec ses événements PostHog. Logique pure testée dans `today/` (réutiliser `wellbeingToday`, `weekDays`, `horses/livingHorse.ts`).
3. **Planifier la semaine le dimanche soir** (notification + écran qui reprend les créneaux de la semaine passée en un toucher) et **cocher depuis la notification** (« Faite » / « Repos » sur le rappel de séance) ; widget interactif ensuite. Toute nouvelle relance entre dans le tableau de CLAUDE.md avec son plafond.
4. **Carnet de santé « à jour »** : statut et prochaine échéance par soin (maréchal, vermifuge, vaccins, dentiste), rappel proposé ; alimente le besoin « Soigner ».
5. Ensuite si le temps le permet : écran bilan de la semaine (consigne dans Design/prompt-ecran-bilan-semaine.md), notification à l'équipe d'un cheval partagé (« Léa a noté une séance », regroupée, désactivable), et les analyses PostHog « quelle action de la 1re semaine annonce un retour à J30 ».

Écartés : série quotidienne, points ou niveaux, tristesse du cheval, classement.

## Petits bugs vus pendant les captures 1.3.2 (à corriger en 1.4.0)

- Budget : le libellé du mois se coupe au milieu du mot (« Décembr/e 2026 »).
- En anglais : la réponse du coach dit « Santé » ; le rôle « Demi-pension » n'est pas traduit dans la fenêtre de partage.
- Résumé de sortie : « Galop : -100 % vs le mois dernier » (statistique négative, à reformuler ou masquer).

## Règles de la session

- Chaque lot : test qui échoue d'abord, puis le code ; `pnpm --filter @cheval/mobile test`, `npx tsc --noEmit`, `npx eslint <fichiers>` dans apps/mobile ; vérification sur simulateur iOS (cf. mémoire tests-simulateur-ios-recette) ; commit en français.
- Le compte démo est le vrai compte de ma compagne : ne rien y modifier hors données `demo_store_*`, jamais son mot de passe dans un fichier.
- Dis-moi à la fin ce qui est fait, ce qui reste, et ce que je dois faire à la main.
