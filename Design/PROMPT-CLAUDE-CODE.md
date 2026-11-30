Tu es lead designer iOS et développeur SwiftUI senior. Tu vas faire la refonte visuelle complète de Horsetrack dans la nouvelle charte « Indigo Lin ».

## Les références (dans le dossier Design/ à la racine du projet)
- `Design/DESIGN.md` : la charte complète (couleurs, typo, grille, composants, navigation, paywall, interdits). C'est la règle.
- `Design/HorsetrackDesignSystem.swift` : les tokens et les composants SwiftUI prêts à l'emploi. Ajoute-le à la cible de l'app.
- `Design/reference-indigo-lin.html` : la maquette visuelle (accueil, planning, onboarding, paywall). Lis le HTML pour comprendre les proportions, les espacements et la hiérarchie.
- `Design/dark-mode-options.html` : les 3 options de mode sombre. L'option A, « Écurie de nuit », est celle déjà mise dans le fichier Swift.

## Règle d'or
On change l'apparence, pas le comportement. Aucune fonctionnalité, aucun écran, aucun texte métier, aucune logique (StoreKit, sync, hors ligne, notifications, rôles, gamification, widget) ne doit disparaître ni changer de comportement. Si un écran a une particularité que la charte ne couvre pas, adapte la charte à l'écran, pas l'inverse.

## Étape 0 — Inventaire (avant de modifier quoi que ce soit)
1. Explore tout le projet et liste chaque écran, sous-écran, feuille, modale, alerte personnalisée, cellule et composant réutilisable. Range-les par onglet et par parcours : Accueil, fiche du cheval et ses sous-écrans, Planning (séances, soins, concours, check-list), séance GPS en direct, Journal, À faire, Coach IA, Équipe et rôles, Profil, onboarding, paywall et moments Premium, gamification (série, fer porte-bonheur, badges, cheval vivant, niveaux, Wrapped), widget.
2. Repère tous les styles en dur : couleurs hex ou `.blue`, polices et tailles fixes, rayons, ombres, padding magiques.
3. Donne-moi cet inventaire et un plan découpé en lots, du plus visible au moins visible. **Attends ma validation avant de coder.**

## Étape 1 — Fondations
- Intègre `HorsetrackDesignSystem.swift`, les polices Fraunces et DM Sans (bundle + `Info.plist`), et vérifie les noms PostScript.
- Remplace toutes les couleurs et polices en dur par les tokens (`Color.ht…`, `Font.ht…`, `HTSpacing`, `HTRadius`).
- Applique la charte à la barre d'onglets, au bouton + partagé, aux barres de navigation et à la recherche.
- Applique aussi les tokens au widget (`Color.ht…` dans l'extension).

## Étape 2 — Refonte écran par écran, par lots
Pour chaque lot :
- utilise les composants (`HTCard`, `HTIconChip`, `HTGaugeBar`, `HTSelectableRow`, `HTAccentTitle`, styles de boutons) au lieu de styles locaux ;
- garde la même couleur pour la même catégorie partout (séance, soin, journal, repos, planning) ;
- vérifie le mode clair et le mode sombre, Dynamic Type jusqu'à XXL, VoiceOver et « Réduire les animations » ;
- ajoute ou mets à jour une `#Preview` en clair et en sombre pour chaque écran touché ;
- compile, lance les tests existants, puis fais un commit par lot avec un message clair.

Ordre conseillé :
1. Accueil (cheval vivant, jauge, série, cartes)
2. Planning, séances et concours
3. Fiche du cheval et ses sous-écrans
4. Journal et À faire
5. Séance GPS en direct (lisible en plein soleil : contrastes forts, gros chiffres)
6. Coach IA
7. Équipe et rôles
8. Profil et réglages
9. Onboarding
10. Paywall et moments Premium (respecte la section 8 de DESIGN.md : prix lus depuis StoreKit, renouvellement, Restaurer, CGU, confidentialité)
11. Gamification (badges, niveaux, garde-robe, Wrapped)

## Ce que tu ne fais pas
- Ne touche pas aux modèles de données, à la persistance, aux migrations ni aux appels réseau.
- N'écris jamais de prix en dur.
- N'introduis pas de nouvelle dépendance sans me demander.
- Ne supprime aucun texte, réglage ou option, même s'ils te semblent peu utilisés : signale-les-moi plutôt.

À la fin de chaque lot, montre-moi un résumé court : les écrans touchés, ce qui a changé visuellement, ce que tu as dû interpréter, et les points à valider.
