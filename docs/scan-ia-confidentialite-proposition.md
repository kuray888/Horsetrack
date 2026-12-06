# Scan IA (1.4.0) : texte proposé pour la Politique de confidentialité

*À valider avant publication. La page `/confidentialite` (apps/api) n'a pas été modifiée : elle part avec l'API quand `main` est poussé.*

## 1. Nouvelle ligne du tableau « Données collectées » (section 2), après « Coach »

| Donnée | Détail | Où |
|---|---|---|
| Scan d'un document (3 scans offerts aux comptes gratuits, puis Premium) | La photo d'une facture, d'une ordonnance, d'un carnet de vaccination ou d'un ticket que vous choisissez de scanner. Elle est envoyée à nos serveurs, lue par le modèle d'intelligence artificielle, puis **effacée aussitôt** : nous ne la gardons pas, et seuls des compteurs techniques (taille, coût, issue) restent pour chaque scan. Ce qui a été lu (date, type de soin, praticien, montant, prochaine échéance écrite) vous est proposé dans le formulaire de l'Application, et **rien n'est enregistré tant que vous ne l'avez pas validé**. Une photo peut montrer des informations personnelles écrites sur le document (votre nom, votre adresse, celle du praticien) : ne scannez que ce que vous acceptez de transmettre. **Rien n'est envoyé sans votre accord** : l'Application vous le demande au premier scan (écran « Autoriser le scan IA ? »), et vous pouvez le retirer à tout moment depuis cet écran. | Bouton « Scanner un document » (« + ») |

## 2. Ligne « Anthropic » du tableau des sous-traitants : texte proposé

> **Anthropic** — Modèle d'intelligence artificielle du coach et du scan de documents (Claude), appelé uniquement par nos serveurs. Données transmises : les faits sur le cheval décrits en section 2 (rubrique « Coach »), le texte de vos questions, et la photo des documents que vous choisissez de scanner. Anthropic n'utilise pas ces données pour entraîner ses modèles et ne les conserve que pour une durée limitée prévue par ses conditions commerciales.

## 3. Version anglaise (« Privacy Policy »)

- Row: *Document scan (3 free scans for free accounts, then Premium)* — The photo of an invoice, prescription, vaccination record or receipt that you choose to scan. It is sent to our servers, read by the AI model, then **deleted immediately**: we do not keep it; only technical counters (size, cost, outcome) remain for each scan. What was read (date, type of care, practitioner, amount, next due date written on the document) is offered in the app's form, and **nothing is saved until you confirm it**. A photo may show personal details written on the document (your name or address, the practitioner's): only scan what you agree to send. **Nothing is sent without your consent**: the app asks at your first scan ("Allow AI scanning?"), and you can withdraw it at any time from that screen.
- Anthropic: *AI model for the coach and document scanning (Claude), called only by our servers. Data sent: the horse facts described in section 2 ("Coach"), the text of your questions, and the photo of the documents you choose to scan. Anthropic does not use this data to train its models and keeps it only for a limited period under its commercial terms.*

## 4. À faire de ton côté

1. Valider ou corriger ce texte. Je l'intègre ensuite dans `/confidentialite` (FR et EN).
2. App Store Connect, section *Confidentialité de l'app* : déclarer **Photos ou vidéos** (fonctionnalité de l'app, non liée au suivi publicitaire, non associée à l'identité si tu le confirmes). Sur Google Play (*Sécurité des données*), faire la même déclaration : photos traitées de façon éphémère.
3. Variable Vercel : le scan a son propre interrupteur, `SCAN_ENABLED=1`, éteint par défaut. Ne l'allumer qu'une fois ce texte publié et les étiquettes des stores à jour. Il partage le plafond mensuel du coach (`COACH_MONTHLY_BUDGET_USD`).
