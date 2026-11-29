-- « À faire » : ordre choisi en faisant glisser les tâches (2026-11-30).
-- Additif : les versions de l'app sans cette colonne l'ignorent, et l'app qui
-- la connaît fonctionne aussi tant qu'elle manque (l'ordre reste alors sur le
-- téléphone). Les droits ne changent pas (politiques todos_*_own).
alter table public.todos add column if not exists position double precision;
