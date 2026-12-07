# Prompt Claude in Chrome : aligner les prix Android en euro

À coller dans l'extension Claude in Chrome, depuis un onglet connecté à la
Play Console (app Horsetrack). Tout ce qui suit la ligne `---`.

---

Tu m'aides à aligner les prix de mes deux abonnements Android dans la Google Play Console, app **Horsetrack** (`com.horsetrack.app`). Aujourd'hui, la France est à 3,99 € (mensuel) et 39,99 € (annuel), TVA comprise. Les autres pays en euro ont reçu la conversion automatique de Google, avec leur propre TVA ajoutée (par exemple 4,79 € en Allemagne). Je veux le même prix TVA comprise dans tous les pays qui paient en euro, comme sur l'App Store.

## Règles absolues

- Ne modifie QUE les prix des pays dont la devise affichée est **EUR**. Ne touche à aucun pays dans une autre devise (CHF, GBP, USD, PLN, SEK, BGN…), même voisin.
- Ne change rien d'autre : ni le délai de grâce, ni le réabonnement, ni les offres d'essai, ni la disponibilité par pays. N'active ni ne désactive rien.
- Ne publie rien en production et n'envoie rien pour examen.
- Si la Play Console affiche un avertissement sur les abonnés existants (« ancienne cohorte de prix », « notifier les abonnés »…), arrête-toi et montre-le-moi avant de valider. Il ne devrait pas y en avoir, car aucun abonné Android n'existe encore.
- Si un écran ne correspond pas à ce que je décris, arrête-toi et demande-moi au lieu de deviner.

## Tâche 1 : forfait mensuel

Play Console → **Monétiser avec Play → Produits → Abonnements → Premium mensuel (`grand_prix_monthly`)** → forfait de base `monthly` → **Voir le forfait de base** → section **Prix et disponibilité** → **Définir les prix**.

1. Dans la liste des pays, sélectionne **tous les pays dont la devise est EUR**, sauf la France, qui est déjà juste. Ce sont normalement : Allemagne, Autriche, Belgique, Chypre, Croatie, Espagne, Estonie, Finlande, Grèce, Irlande, Italie, Lettonie, Lituanie, Luxembourg, Malte, Pays-Bas, Portugal, Slovaquie, Slovénie, ainsi que, s'ils sont dans la liste et en EUR : Bulgarie, Monaco, Andorre, Saint-Marin, Vatican, Monténégro, Kosovo, Réunion, Guadeloupe, Martinique, Guyane française, Mayotte, Saint-Pierre-et-Miquelon. Fie-toi à la devise affichée, pas à ma liste.
2. **Mettre à jour le prix** → saisis **3,99 EUR**. Si la fenêtre propose « prix TVA comprise » ou « hors taxes », choisis le prix que paie le client, **TVA comprise** : la colonne « Prix » doit afficher 3,99 EUR pour chacun.
3. Valide, puis **Enregistrer** en bas de la page.
4. Vérifie : en tapant « Allemagne », puis « Belgique », puis « France » dans la recherche de la section Prix, chacun doit afficher **3,99 EUR**.

## Tâche 2 : forfait annuel

Même chemin avec **Premium annuel (`grand_prix_annual`)** → forfait de base `annual` : même sélection de pays en EUR, prix **39,99 EUR** TVA comprise, enregistre, puis vérifie Allemagne, Belgique et France.

## Compte rendu attendu

Un tableau : forfait, nombre de pays modifiés, liste des pays en EUR passés à 3,99 / 39,99, pays en EUR laissés de côté (et pourquoi), et tout avertissement vu.
