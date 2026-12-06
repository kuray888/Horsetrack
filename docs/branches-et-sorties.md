# Branches et sorties — état au 30/11/2026

## La ligne principale (chaque branche contient la précédente)

```
main (13/11, version 1.3.0 dans app.json)
 └─ release/1.3.0  (publiée sur l'App Store)
     ├─ release/1.3.1  → release/1.3.2  (Noël, Wrapped)
     └─ release/1.4.0  (onboarding v2, À faire, + tout le contenu 1.3.1/1.3.2 recopié)
         └─ feature/serie-hebdo
             └─ feature/retention-1-4-0
                 └─ feature/audit-ameliorations
                     └─ feature/cheval-vivant  (version 1.4.0, cheval vivant éteint)
```

`feature/cheval-vivant` contient TOUT : aucun commit de 1.3.1, 1.3.2,
1.4.0, À faire ou des correctifs du 15-16/11 n'y manque (vérifié par
`git cherry` : les 2 commits marqués absents y sont sous un autre hash,
a9194b6 et fbcd542).

## Calendrier proposé

| Version | Branche à publier | Contenu | Avant de soumettre |
|---|---|---|---|
| 1.3.1 | release/1.3.1 (build 47 sur TestFlight) | Promo de Noël, rappel de fin d'essai à 2 j | Tester sur TestFlight, soumettre |
| **1.3.2** | release/1.3.2 (11 commits non poussés) | Wrapped 2026 (bandeau dès le 1/12, notification le 2/12) | **Urgent** : pousser, build EAS, soumettre aujourd'hui ou demain. Kit : docs/soumission-app-store-1.3.2.md |
| 1.4.0 | feature/cheval-vivant (renommer en release/1.4.0 ou l'y fusionner : avance rapide) | Onboarding v2, À faire, série hebdo, améliorations de l'audit, Accueil allégé, cheval vivant ÉTEINT | SQL (À faire, e-mails), recette simulateur, `LIVING_HORSE_ENABLED` reste `false` |
| 1.5.0 | même ligne | Cheval vivant allumé, box à décorer | Images Higgsfield, test A/B témoin/cheval vivant |

Une seule version en revue à la fois ; mesurer 1 à 2 semaines entre deux.

## L'API (déployée depuis `main`)

- `origin/main` = main du 13/11 + 88c53f4 (tâche quotidienne des e-mails).
- `api/emails-cycle-de-vie` (poussée) n'est PAS dans `origin/main` :
  e-mails de cycle de vie et e-mail d'échec de paiement.
- Avant tout nouveau push sur `main` : y fusionner la ligne publiée
  (release/1.3.x) et `api/emails-cycle-de-vie`, `pnpm --filter @cheval/api
  run build`, puis vérifier `/api/email/unsubscribe` → 400 et
  `tools/check-prod.sh`.

## Branches à supprimer (tout leur contenu est déjà ailleurs)

Entièrement dans `main` : pro/planning, v1.2, release/1.1.3,
onboarding/compte-apres-cheval, apple-release, site-vitrine,
fix/vercel-site-config, android, feat/v1-plus-lot1 à lot5,
multi-horse-entries, integration/reconcile,
fix/apple-signin-securestore-race, fix/horse-photo-persistence.

Entièrement dans `feature/cheval-vivant` : release/1.3.0 (garder tant que
c'est la version en ligne), release/1.4.0, feature/a-faire,
feature/serie-hebdo, feature/retention-1-4-0, feature/audit-ameliorations,
fix/retours-16-11, ux/harmonisation-audit, ux/chantiers.

Worktrees à nettoyer : /private/tmp/horsetrack-fix-apple-signin et
/private/tmp/horsetrack-photo-bug (« prunable »), ~/Developer/Horsetrack-a-faire.

## À garder (contenu unique)

- backup/audit-2026-11-15 : 2 commits jamais repris (boutons de l'Accueil,
  agrandissement du texte Dynamic Type, WIP).
- backup/avant-nettoyage-historique, main-old-pre-reconciliation,
  feat/continuous-ai-program : anciennes histoires, à archiver (tag) plutôt
  qu'à garder comme branches.
