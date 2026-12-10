-- L'ancienneté d'un compte (createdAt) ne se réécrit pas depuis l'app : les
-- codes promo « comptes récents » et le parrainage s'y fient.
select t.add_user('00000000-0000-0000-0000-000000000d01', 'd1@test.fr');
update public.rider_profiles set "createdAt" = now() - interval '400 days' where "userId" = '00000000-0000-0000-0000-000000000d01';
update public.users set "createdAt" = now() - interval '400 days' where id = '00000000-0000-0000-0000-000000000d01';

select t.login('00000000-0000-0000-0000-000000000d01', 'd1@test.fr');
update public.rider_profiles set "createdAt" = now() where "userId" = '00000000-0000-0000-0000-000000000d01';
select t.logout();
insert into t.results (ok, label)
  select (select "createdAt" < now() - interval '300 days' from public.rider_profiles where "userId" = '00000000-0000-0000-0000-000000000d01'), 'rider_profiles.createdAt inchangé';

select t.login('00000000-0000-0000-0000-000000000d01', 'd1@test.fr');
update public.users set "createdAt" = now() where id = '00000000-0000-0000-0000-000000000d01';
select t.logout();
insert into t.results (ok, label)
  select (select "createdAt" < now() - interval '300 days' from public.users where id = '00000000-0000-0000-0000-000000000d01'), 'users.createdAt inchangé';
