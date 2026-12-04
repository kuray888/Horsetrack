# Visuels à créer pour la 1.4.0

*Pour : toi, avec ChatGPT ou un autre générateur d'images. Une fois les fichiers déposés dans les dossiers indiqués, je les branche (une ligne de code par image).*

## Règles communes (à recopier en tête de chaque demande)

> Pictogramme d'une seule couleur, **noir pur (#000000) sur fond 100 % transparent** (PNG avec canal alpha, aucun fond blanc ni damier), trait épais et régulier, formes simples et arrondies, lisible à 40 px. Style « silhouette plate », cohérent avec un fer à cheval stylisé. Aucun texte, aucun chiffre, aucun dégradé, aucune ombre. Sujet centré, marge de 8 % autour. Format carré 1024 × 1024 px.

- L'app teinte elle-même le noir (indigo, terracotta, or…) selon la palette et le mode sombre. Une image en couleur ne pourrait pas être teintée.
- Je réduis ensuite en 192 × 192 px, comme les badges actuels (`apps/mobile/assets/badges`).
- Vérifie la transparence avant de m'envoyer une image. Beaucoup de générateurs rendent un faux damier ou un fond blanc : il faut alors la détourer.

## 1. Badges sans dessin aujourd'hui (priorité haute)

Ces badges existent déjà dans l'app, mais s'affichent avec une icône générique. Nom du fichier → sujet à dessiner :

| Fichier | Badge(s) | Sujet à dessiner |
|---|---|---|
| `rosette.png` | Rosette de bronze, d'argent, d'or (nouveaux, 1.4.0) | Une rosette de concours vue de face : disque plissé en pétales, médaillon central, deux rubans pendants |
| `km.png` | 100 km parcourus | Un chemin qui serpente vers un petit fanion planté au loin |
| `journal.png` | Premier souvenir, 10 souvenirs | Un carnet ouvert avec un marque-page en ruban |
| `secret_christmas.png` | Secret « Noël à l'écurie » | Un sapin simple, une petite étoile à son sommet |
| `secret_rain.png` | Secret « Même sous la pluie » | Une tête de cheval de profil sous trois gouttes de pluie |
| `secret_dawn.png` | Secret « Aux aurores » | Un soleil à moitié levé sur une ligne d'horizon, trois rayons |
| `streak_8.png` *(facultatif)* | 8 semaines d'affilée | Deux fers à cheval qui se chevauchent (aujourd'hui, il reprend le dessin de 4 semaines) |

## 2. Rosette de la saison (facultatif : elle est déjà dessinée par le code)

La rosette de la fiche du cheval est dessinée par l'app : chaque ruban se colore selon ce qui a été fait. Rien n'est donc bloquant. Si tu veux une version plus riche plus tard, il faudrait **les mêmes 3 images en noir sur transparent, au même cadrage** :

- `rosette_coeur.png` : le médaillon central seul (un fer à cheval en relief).
- `rosette_rubans.png` : les deux rubans pendants seuls.
- `rosette_petale.png` : un pétale plissé seul, pointe vers le haut. Je le répète 13 fois en cercle.

## 3. Petites icônes de la récompense après saisie (facultatif)

Aujourd'hui, ce sont les icônes du jeu standard (étoile à 4 branches, coche). Pour un rendu plus « maison », mêmes règles, en 512 × 512 px :

- `reward_star.png` : une étoile à 4 branches, légèrement arrondie.
- `reward_horseshoe.png` : un fer à cheval qui brille, avec 3 petits traits autour.

## 4. Visuels de la fiche App Store 1.4.0 (après validation à l'écran)

Une fois la 1.4.0 vue sur ton téléphone, je refais les captures avec le même outil que pour la 1.3.2 (`tools/store-screenshots`). Les nouveautés à montrer :

1. « La semaine de Floy » sur l'Accueil.
2. La rosette de la saison sur la fiche.
3. Le scan d'une facture, avec « Voici ce que j'ai lu ».
4. Le carnet de santé « à jour ».

Il me faut alors un compte de démonstration avec des données. Le compte démo est celui de ta compagne : je n'y touche pas sans ton accord.
