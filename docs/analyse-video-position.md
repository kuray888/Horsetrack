# Analyse vidéo de la position du cavalier — concept (à valider)

État : proposition du 2026-12-09, rien n'est codé. Décisions à prendre par toi :
confidentialité (vidéo d'une personne), formule (gratuit/Premium), lancement d'un
prototype.

## L'idée en une phrase

Le cavalier filme 10 à 20 s de profil (au pas ou au trot). Le téléphone repère
son squelette et mesure sa position. Gin dit ensuite ce qui va bien et 2 ou 3
axes de travail, chacun relié à des exercices de la bibliothèque.

## Pourquoi le coût reste minuscule : le téléphone fait le gros du travail

L'API de Claude ne lit pas de vidéo, seulement des images. Envoyer la vidéo
entière n'est donc ni possible ni utile. Le travail est réparti en trois
temps.

1. **Sur l'iPhone, gratuit et hors ligne.**
   - Apple Vision (`VNDetectHumanBodyPoseRequest`, iOS 14 et plus) donne 19
     points du corps sur chaque image.
   - On l'applique à environ 2 images par seconde.
   - Un module Expo local fait ce travail, comme `modules/guided-activity`.
2. **Les mesures, calculées par le code et non par l'IA**, pour chaque image puis
   en médiane et en régularité :
   - l'alignement oreille, épaule, hanche, talon (la ligne verticale du
     cavalier) ;
   - l'inclinaison du buste (en avant ou en arrière) ;
   - l'angle du coude et la hauteur des mains ;
   - le talon par rapport à la hanche (jambe trop en avant ou trop en
     arrière) ;
   - la régularité de ces mesures sur la durée (stabilité).
3. **Gin (Claude Haiku 5.5) explique.** On lui envoie les mesures (quelques
   centaines de tokens) et 4 images clés réduites à 768 px de large, soit
   environ 430 tokens chacune.
   - Sortie structurée : points forts, 2 ou 3 axes, et pour chaque axe des
     exercices pris dans une liste FERMÉE de la bibliothèque, vérifiée par le
     serveur (même principe que les sources du coach).
   - Rien n'est gardé côté serveur, comme pour le scan IA.

| Poste | Tokens | Coût |
|---|---|---|
| Consigne (en cache après le 1er appel) | ~2 000 | ~0,00002 $ |
| Mesures en JSON | ~500 | 0,00005 $ |
| 4 images à 768 × 432 | ~1 700 | 0,00017 $ |
| Réponse | ~400 | 0,0002 $ |
| **Par analyse** | | **≈ 0,0005 $** |

Ce sont des tarifs calculés à partir des prix publiés, pas une mesure. La mesure
réelle se ferait dans un jeu de cas, comme pour le coach (`COACH_EVAL`).

À 20 analyses par mois et par abonné, cela fait environ 0,01 $. Même avec 8
images en 1280 × 720, on reste autour de 0,0015 $ par analyse.

## Ce que l'utilisateur voit

1. Dans l'onglet Coach : « Analyser ma position », avec un rappel de comment
   filmer (de profil, cheval entier dans l'image, 10 à 20 s, au pas ou au trot).
2. Filmer ou choisir une vidéo. Le calcul se fait sur le téléphone, avec une
   barre de progression.
3. Le résultat :
   - l'image clé avec le squelette dessiné par-dessus (SVG) et la ligne
     verticale idéale ;
   - les mesures en mots (« Ton buste penche vers l'avant d'environ 12° au
     trot ») ;
   - les axes de Gin, chacun avec le bouton « Ajouter à ma prochaine séance »
     (déjà existant dans la bibliothèque).
4. L'historique : comparer avec la dernière analyse (« Ton buste est plus droit
   qu'il y a 3 semaines »). C'est un levier de rétention.

## Limites à assumer

- **La caméra compte.** Une vidéo de face ou de trois quarts fausse les angles.
  On le vérifie dans le code (épaules qui se chevauchent ou non) et on demande
  de refilmer plutôt que d'inventer.
- **Cavalier à cheval.** Vision est entraînée sur des personnes. Elle devrait
  détecter un cavalier de profil, mais je ne l'ai pas vérifié. D'où le
  prototype de l'étape 0.
- **Le cheval.** Apple ne détecte pas la posture d'un cheval (sa détection
  d'animaux vise chats et chiens). Surtout, juger une allure ou une boiterie
  serait un diagnostic. On n'analyse donc que le cavalier, jamais le cheval.
- **Ce n'est pas un enseignant.** Le texte le dit, et chaque axe renvoie vers
  « ton enseignant ».

## Confidentialité : à toi de décider

- Une vidéo montre une personne, parfois d'autres cavaliers ou des mineurs en
  club. Proposition :
  - la vidéo ne quitte jamais le téléphone ;
  - seules 4 images réduites partent, puis sont supprimées après la réponse ;
  - un accord dédié, comme le scan ;
  - la politique de confidentialité et les étiquettes App Store
    (« Photos ou vidéos ») mises à jour avant le lancement.
- Rien n'est entraîné ni gardé chez Anthropic, comme pour le coach.

## Formule (proposition, à toi de décider)

- Une analyse offerte pour essayer, puis Premium avec un quota serveur (par
  exemple 20 par mois), sur le modèle du scan IA (`lib/scan/`, journal
  `coach_calls`).

## Étapes

0. **Prototype de mesure, environ 1 jour.**
   - Module Vision et calcul des angles sur 10 vraies vidéos que tu fournis.
   - Résultat attendu : un tableau de détection réussie ou ratée, et les angles
     comparés à ton œil.
   - On ne continue que si la détection tient à cheval.
1. **MVP, environ 3 à 4 jours.**
   - Écran de prise de vue, calcul sur le téléphone, squelette dessiné.
   - Route `/api/coach/position` (Haiku, sortie structurée, liste fermée
     d'exercices, quota, plafond de dépense).
   - Tests, jeu de cas payant.
2. **Ensuite.** Comparaison avec la dernière analyse, puis analyse en direct
   pendant la séance guidée (le téléphone posé au bord de la carrière).
