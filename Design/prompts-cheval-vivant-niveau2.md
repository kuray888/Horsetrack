# Cheval vivant, niveau 2 : images à générer (outil open source)

Pour : Stable Diffusion XL, Flux, ComfyUI ou équivalent. Le niveau 1 (animations dans l'app) est fait. Ces images permettent ensuite de montrer l'humeur sur chaque robe, de poser le cheval sur des décors et de l'habiller.

## Règle technique la plus importante

**Fond transparent (PNG avec canal alpha)**, ou à défaut un fond **vert uni `#00FF00`** (incrustation), sans halo, sans ombre portée, sans étincelles dessinées autour.

Les dessins actuels ont le fond nuit et le halo lumineux peints dans l'image. On ne peut donc pas les poser sur un pré ou dans un box : le halo reste et les jambes noires disparaissent au détourage. Les étincelles sont ajoutées par l'app : il ne faut pas les dessiner.

## Style (identique aux 12 robes existantes)

Référence : `~/Desktop/Horsetrack_Cheval_vivant/02_Cheval_et_robes/` (bai.png, alezan.png…).

> Illustration 2D vectorielle d'un cheval de sport adulte, style cartoon élégant pour une app iPhone premium, anatomie respectée, aplats de couleur avec ombrage doux, contour fin sombre, grand œil expressif et bienveillant, vue de trois quarts tournée vers la droite, cheval entier visible des oreilles aux sabots, **fond transparent**, sans décor, sans ombre au sol, sans halo, sans texte. Pas enfantin, pas de mascotte, pas de couleurs saturées.

Robe à remplacer à chaque fois : bai, bai brun, alezan, alezan crins lavés, gris, gris pommelé, noir, isabelle, palomino, pie, appaloosa, rouan (avec les balzanes et listes de la planche de référence).

## 1. Les 4 humeurs × 12 robes (48 images, priorité 1)

Même cadrage, même taille de cheval, seule l'attitude change :

| Humeur | Attitude |
|---|---|
| `rayonnant` | tête haute, oreilles en avant, encolure arrondie, un antérieur levé, l'air fier et joyeux |
| `content` | debout détendu, oreilles en avant, petit sourire, regard doux vers nous |
| `calme` | couché ou au repos, yeux mi-clos, oreilles détendues, paisible (jamais triste) |
| `attend` | debout, tête tournée vers nous, oreilles dressées, curieux, comme s'il guettait quelqu'un (jamais triste) |

Nom des fichiers : `{humeur}_{robe}.png`, par exemple `content_alezan_crins_laves.png`. Taille : 1024 × 1280, cheval centré, marge de 8 % autour.

## 2. Décors (4 images, priorité 2)

Format 16:9, 1600 × 900, **sans cheval**, même style plat, couleurs douces :
- `decor_pre` : pré, barrière blanche, grand arbre, lumière de jour ;
- `decor_box` : intérieur d'écurie en bois, filet à foin, lumière chaude du soir ;
- `decor_carriere` : carrière en sable avec deux obstacles, jour ;
- `decor_nuit` : pré la nuit, ciel bleu nuit `#172D4F`, quelques étoiles.

Laisser le tiers gauche du sol dégagé : le cheval s'y pose.

## 3. Tenues (priorité 3)

Mêmes 12 robes, pose `content`, fond transparent :
- `tenue_concours_{robe}` : tapis blanc, bonnet assorti, tresses ;
- `tenue_repos_{robe}` : couverture indigo `#231B6B` à liseré terracotta.

## Où déposer

Un dossier `Design/cheval-vivant-niveau2/` dans le projet, avec les noms ci-dessus. L'app passera automatiquement à l'humeur dessinée de chaque robe dès que les fichiers sont là (`horses/neoArtIndex.ts` se régénère avec `tools/neo-art/import.sh`).
