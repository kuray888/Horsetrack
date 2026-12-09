# PostHog : suivre les nouveautés de la 1.4.0

Requêtes HogQL à coller dans PostHog (SQL > New query), ou à transformer en insights. Toutes excluent les builds de test, comme le veut CLAUDE.md : `build_channel` n'est jamais development, preview, simulator ni unknown (et jamais « = production », les versions d'avant la 1.4.0 n'envoient pas la propriété).

## 1. « Je te préviens pour … ? » : combien acceptent les rappels

```sql
SELECT
  countIf(properties.granted = true) AS acceptent,
  countIf(properties.later = true) AS plus_tard,
  count() AS vus,
  round(100 * countIf(properties.granted = true) / count(), 1) AS pct_acceptent
FROM events
WHERE event = 'onboarding_reminders_answered'
  AND timestamp > now() - INTERVAL 30 DAY
  AND coalesce(properties.build_channel, '') NOT IN ('development', 'preview', 'simulator', 'unknown')
```

## 2. « Comment va … aujourd'hui ? » : part des actifs qui répondent

```sql
WITH actifs AS (
  SELECT toDate(timestamp) AS jour, count(DISTINCT person_id) AS n
  FROM events
  WHERE event = 'app_opened' AND timestamp > now() - INTERVAL 30 DAY
    AND coalesce(properties.build_channel, '') NOT IN ('development', 'preview', 'simulator', 'unknown')
  GROUP BY jour
), repondent AS (
  SELECT toDate(timestamp) AS jour, count(DISTINCT person_id) AS n
  FROM events
  WHERE event = 'daily_checkin' AND timestamp > now() - INTERVAL 30 DAY
    AND coalesce(properties.build_channel, '') NOT IN ('development', 'preview', 'simulator', 'unknown')
  GROUP BY jour
)
SELECT actifs.jour, actifs.n AS actifs, repondent.n AS repondent, round(100 * repondent.n / actifs.n, 1) AS pct
FROM actifs LEFT JOIN repondent ON actifs.jour = repondent.jour
ORDER BY actifs.jour
```

Répartition des réponses et des gênes : `daily_checkin` par `properties.state`, `discomfort_noted` par `properties.zone`.

## 3. Séance guidée : commencée, terminée, à l'écoute

```sql
SELECT
  countIf(event = 'guided_session_started') AS commencees,
  countIf(event = 'guided_session_started' AND properties.voice = true) AS a_l_ecoute,
  countIf(event = 'guided_session_finished') AS terminees,
  round(100 * countIf(event = 'guided_session_finished') / countIf(event = 'guided_session_started'), 1) AS pct_terminees
FROM events
WHERE event IN ('guided_session_started', 'guided_session_finished')
  AND timestamp > now() - INTERVAL 30 DAY
  AND coalesce(properties.build_channel, '') NOT IN ('development', 'preview', 'simulator', 'unknown')
```

## 4. Semaine préparée : vue, modifiée, planifiée

```sql
SELECT event, properties.premium AS premium, count() AS n, count(DISTINCT person_id) AS personnes
FROM events
WHERE event IN ('coach_week_viewed', 'coach_week_edited', 'coach_week_planned', 'coach_week_ai')
  AND timestamp > now() - INTERVAL 30 DAY
  AND coalesce(properties.build_channel, '') NOT IN ('development', 'preview', 'simulator', 'unknown')
GROUP BY event, premium
ORDER BY event
```

## 5. Urgence, conseil du jour, visite d'accueil

```sql
SELECT event, count() AS n, count(DISTINCT person_id) AS personnes
FROM events
WHERE event IN ('emergency_opened', 'emergency_call', 'emergency_vet_picked', 'daily_tip_opened', 'welcome_tour_closed')
  AND timestamp > now() - INTERVAL 30 DAY
  AND coalesce(properties.build_channel, '') NOT IN ('development', 'preview', 'simulator', 'unknown')
GROUP BY event
ORDER BY n DESC
```

Visite d'accueil : `welcome_tour_closed` avec `properties.completed` (allée jusqu'au bout ou passée) et `properties.step` (où on la quitte).

## 6. Effet sur la rétention (avant / après la 1.4.0)

Comparer la rétention J1 / J7 / J30 sur `app_opened` des cohortes inscrites avant et après la sortie de la 1.4.0 (insight Retention, premier événement `onboarding_completed`, retour `app_opened`, même filtre `build_channel`). Ne pas conclure avant environ 4 semaines de cohortes (≈ 380 nouveaux comptes par mois).
