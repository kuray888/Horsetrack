-- Rendez-vous « Masseur équin » (2026-11-19) — à exécuter dans l'éditeur SQL
-- Supabase (prod), étape par étape.
--
-- Pourquoi : la version en ligne (1.2.0, « 1.0.8 » sur l'App Store) ne connaît
-- pas le type MASSEUR et plante à l'Accueil (APPT_META[type] introuvable dans
-- upcomingEventMeta) dès qu'un cheval qu'elle affiche — possédé ou partagé —
-- en a un. Ces rendez-vous ont été créés avec des builds TestFlight 1.3.0
-- d'avant le 17/11 (le type n'est plus proposé à la création depuis 3f0ac12).
--
-- 1) Voir ce qui est concerné (lecture seule).
select a.id, a."horseId", h.name as cheval, a.title, a.date, a.professional
from public.appointments a
join public.horses h on h.id = a."horseId"
where a.type = 'MASSEUR'
order by a.date;

-- 2) Les convertir en OSTEO, le type de soin le plus proche que toutes les
-- versions connaissent. Le libellé « Masseur équin » est gardé dans le titre
-- quand il est vide, pour que la 1.3.0 l'affiche toujours ainsi. Ne rien
-- exécuter tant que l'étape 1 n'a pas été relue.
--
-- update public.appointments
-- set type = 'OSTEO',
--     title = case when coalesce(trim(title), '') = '' then 'Masseur équin' else title end,
--     "updatedAt" = now()
-- where type = 'MASSEUR';
