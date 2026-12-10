-- Blocs de programme : personnels, jamais visibles d'un autre compte ni de
-- l'équipe d'un cheval partagé ; gratuits ; bornés.
select t.add_user('00000000-0000-0000-0000-000000000e01', 'a@test.fr');
select t.add_user('00000000-0000-0000-0000-000000000e02', 'b@test.fr');

select t.login('00000000-0000-0000-0000-000000000e01', 'a@test.fr');
select t.allowed('Gratuit : crée son bloc', $$insert into public.program_blocks (id, "userId", "horseId", kind, "startedAt", weeks, status, data, "updatedAt") values ('pb1', '00000000-0000-0000-0000-000000000e01', 'h1', 'focus', '2026-12-07', 6, 'active', '{"sessions":[]}', now())$$);
select t.allowed('Modifie son bloc (upsert)', $$insert into public.program_blocks (id, "userId", "horseId", kind, "startedAt", weeks, status, data, "updatedAt") values ('pb1', '00000000-0000-0000-0000-000000000e01', 'h1', 'focus', '2026-12-07', 6, 'abandoned', '{}', now()) on conflict (id) do update set status = excluded.status$$);
select t.denied('Type inconnu refusé', $$insert into public.program_blocks (id, "userId", "horseId", kind, "startedAt", weeks, data, "updatedAt") values ('pb2', '00000000-0000-0000-0000-000000000e01', 'h1', 'concours', '2026-12-07', 6, '{}', now())$$);
select t.denied('Date mal écrite refusée', $$insert into public.program_blocks (id, "userId", "horseId", kind, "startedAt", weeks, data, "updatedAt") values ('pb3', '00000000-0000-0000-0000-000000000e01', 'h1', 'fitness', '7 décembre', 6, '{}', now())$$);
select t.denied('Durée hors bornes refusée', $$insert into public.program_blocks (id, "userId", "horseId", kind, "startedAt", weeks, data, "updatedAt") values ('pb4', '00000000-0000-0000-0000-000000000e01', 'h1', 'fitness', '2026-12-07', 40, '{}', now())$$);
select t.denied('État inconnu refusé', $$insert into public.program_blocks (id, "userId", "horseId", kind, "startedAt", weeks, status, data, "updatedAt") values ('pb5', '00000000-0000-0000-0000-000000000e01', 'h1', 'fitness', '2026-12-07', 6, 'perdu', '{}', now())$$);
select t.denied('Ne crée pas un bloc au nom d''un autre', $$insert into public.program_blocks (id, "userId", "horseId", kind, "startedAt", weeks, data, "updatedAt") values ('pb6', '00000000-0000-0000-0000-000000000e02', 'h1', 'fitness', '2026-12-07', 6, '{}', now())$$);
select t.allowed('Au plus 24 : les 23 suivants passent', $$insert into public.program_blocks (id, "userId", "horseId", kind, "startedAt", weeks, data, "updatedAt") select 'pbx' || g, '00000000-0000-0000-0000-000000000e01', 'h1', 'fitness', '2026-12-07', 6, '{}', now() from generate_series(1, 23) g$$);
select t.denied('Le 25e est refusé', $$insert into public.program_blocks (id, "userId", "horseId", kind, "startedAt", weeks, data, "updatedAt") values ('pb25', '00000000-0000-0000-0000-000000000e01', 'h1', 'fitness', '2026-12-07', 6, '{}', now())$$);
select t.sees('Voit ses 24 blocs', 'select 1 from public.program_blocks', 24);
select t.logout();

select t.login('00000000-0000-0000-0000-000000000e02', 'b@test.fr');
select t.sees('Un autre compte ne voit rien', 'select 1 from public.program_blocks', 0);
select t.denied('Un autre compte ne le modifie pas', $$update public.program_blocks set status = 'abandoned' where id = 'pb1'$$);
select t.denied('Un autre compte ne le supprime pas', $$delete from public.program_blocks where id = 'pb1'$$);
select t.denied('Un autre compte ne se l''approprie pas', $$update public.program_blocks set "userId" = '00000000-0000-0000-0000-000000000e02' where id = 'pb1'$$);
select t.logout();

select t.login('00000000-0000-0000-0000-000000000e01', 'a@test.fr');
select t.allowed('Supprime son bloc', $$delete from public.program_blocks where id = 'pb1'$$);
select t.logout();
