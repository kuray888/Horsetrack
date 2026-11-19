-- Tâches « À faire » : personnelles, jamais visibles d'un autre compte, même
-- sur un cheval partagé ; gratuites et sans limite.
select t.add_user('00000000-0000-0000-0000-000000000c01', 'a@test.fr');
select t.add_user('00000000-0000-0000-0000-000000000c02', 'b@test.fr');

select t.login('00000000-0000-0000-0000-000000000c01', 'a@test.fr');
select t.allowed('Gratuit : crée une tâche sans cheval', $$insert into public.todos (id, "userId", title, "updatedAt") values ('td1', '00000000-0000-0000-0000-000000000c01', 'Commander le foin', now())$$);
select t.allowed('Crée une tâche pour deux chevaux', $$insert into public.todos (id, "userId", title, "horseIds", "updatedAt") values ('td2', '00000000-0000-0000-0000-000000000c01', 'Vermifuger', '{h1,h2}', now())$$);
select t.allowed('Gratuit : pas de limite (3e, 4e… tâche)', $$insert into public.todos (id, "userId", title, "updatedAt") select 'tdx' || g, '00000000-0000-0000-0000-000000000c01', 'T' || g, now() from generate_series(1, 20) g$$);
select t.allowed('Coche sa tâche', $$update public.todos set "doneAt" = now() where id = 'td1'$$);
select t.allowed('Modifie sa tâche (upsert)', $$insert into public.todos (id, "userId", title, "updatedAt") values ('td1', '00000000-0000-0000-0000-000000000c01', 'Commander 20 bottes', now()) on conflict (id) do update set title = excluded.title$$);
select t.denied('Titre vide refusé', $$insert into public.todos (id, "userId", title, "updatedAt") values ('td3', '00000000-0000-0000-0000-000000000c01', '   ', now())$$);
select t.denied('Ne crée pas une tâche au nom d''un autre', $$insert into public.todos (id, "userId", title, "updatedAt") values ('td4', '00000000-0000-0000-0000-000000000c02', 'Piège', now())$$);
select t.sees('Voit ses 22 tâches', 'select 1 from public.todos', 22);
select t.logout();

select t.login('00000000-0000-0000-0000-000000000c02', 'b@test.fr');
select t.sees('Un autre compte ne voit rien', 'select 1 from public.todos', 0);
select t.denied('Un autre compte ne coche pas', $$update public.todos set "doneAt" = now() where id = 'td2'$$);
select t.denied('Un autre compte ne supprime pas', $$delete from public.todos where id = 'td2'$$);
select t.denied('Un autre compte ne s''approprie pas une tâche', $$update public.todos set "userId" = '00000000-0000-0000-0000-000000000c02' where id = 'td2'$$);
select t.logout();

select t.login('00000000-0000-0000-0000-000000000c01', 'a@test.fr');
select t.allowed('Supprime sa tâche', $$delete from public.todos where id = 'td2'$$);
select t.logout();
