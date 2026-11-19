-- Tâches « À faire » (1.4.0, 2026-11-19) — à exécuter dans l'éditeur SQL
-- Supabase (prod) AVANT de mettre en circulation un build qui les propose.
-- Idempotent, sans effet sur les données existantes. Recopie la section
-- a-faire de rls.sql (vérifié par test:rls).

create table if not exists public.todos (
  id text primary key,
  "userId" text not null references public.users(id) on delete cascade on update cascade,
  title text not null,
  "horseIds" text[] not null default '{}',
  "dueDate" timestamp(3),
  "doneAt" timestamp(3),
  "createdAt" timestamp(3) not null default current_timestamp,
  "updatedAt" timestamp(3) not null
);
create index if not exists "todos_userId_idx" on public.todos ("userId");
grant all on public.todos to authenticated, service_role;

-- >>> a-faire (1.4.0, 2026-11-19)
-- Tâches « À faire » : personnelles. Seul leur auteur les voit, les crée, les
-- modifie et les supprime ; rien ne passe par les chevaux (un cheval partagé
-- n'expose pas les tâches de son propriétaire à l'équipe, et inversement).
-- Gratuit, sans limite. Titre de 1 à 200 caractères, 50 chevaux au plus.
alter table public.todos enable row level security;

drop policy if exists "todos_select_own" on public.todos;
create policy "todos_select_own" on public.todos
  for select using ("userId" = auth.uid()::text);
drop policy if exists "todos_insert_own" on public.todos;
create policy "todos_insert_own" on public.todos
  for insert with check ("userId" = auth.uid()::text);
drop policy if exists "todos_update_own" on public.todos;
create policy "todos_update_own" on public.todos
  for update using ("userId" = auth.uid()::text) with check ("userId" = auth.uid()::text);
drop policy if exists "todos_delete_own" on public.todos;
create policy "todos_delete_own" on public.todos
  for delete using ("userId" = auth.uid()::text);

create or replace function public.todo_rules()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if length(trim(new.title)) = 0 or length(new.title) > 200 then
    raise exception 'todo: title must be 1 to 200 characters';
  end if;
  if coalesce(array_length(new."horseIds", 1), 0) > 50 then
    raise exception 'todo: at most 50 horses';
  end if;
  return new;
end;
$$;

drop trigger if exists todos_rules on public.todos;
create trigger todos_rules
  before insert or update on public.todos
  for each row execute function public.todo_rules();
-- <<< a-faire
