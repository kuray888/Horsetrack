-- Blocs de programme (1.4.0, 2026-12-10) — à exécuter dans l'éditeur SQL
-- Supabase (prod) pour que les blocs suivent le compte (nouveau téléphone,
-- réinstallation). SANS ce script l'app fonctionne : les blocs restent sur
-- l'appareil et partent dès que la table existe. Idempotent, sans effet sur
-- les données existantes. Recopie la section blocs-programme de rls.sql
-- (vérifié par test:rls).

create table if not exists public.program_blocks (
  id text primary key,
  "userId" text not null references public.users(id) on delete cascade on update cascade,
  "horseId" text not null,
  kind text not null,
  "startedAt" text not null,
  weeks integer not null,
  status text,
  data jsonb not null default '{}',
  "createdAt" timestamp(3) not null default current_timestamp,
  "updatedAt" timestamp(3) not null
);
create index if not exists "program_blocks_userId_idx" on public.program_blocks ("userId");
grant all on public.program_blocks to authenticated, service_role;

-- >>> blocs-programme (1.4.0, 2026-12-10)
-- Blocs de programme commencés : personnels. Seul leur auteur les voit, les
-- crée, les modifie et les supprime ; rien ne passe par les chevaux (l'équipe
-- d'un cheval partagé ne voit pas le bloc de son propriétaire, et inversement).
-- Gratuit : commencer et suivre un bloc ne dépend d'aucune formule.
alter table public.program_blocks enable row level security;

drop policy if exists "program_blocks_select_own" on public.program_blocks;
create policy "program_blocks_select_own" on public.program_blocks
  for select using ("userId" = auth.uid()::text);
drop policy if exists "program_blocks_insert_own" on public.program_blocks;
create policy "program_blocks_insert_own" on public.program_blocks
  for insert with check ("userId" = auth.uid()::text);
drop policy if exists "program_blocks_update_own" on public.program_blocks;
create policy "program_blocks_update_own" on public.program_blocks
  for update using ("userId" = auth.uid()::text) with check ("userId" = auth.uid()::text);
drop policy if exists "program_blocks_delete_own" on public.program_blocks;
create policy "program_blocks_delete_own" on public.program_blocks
  for delete using ("userId" = auth.uid()::text);

create or replace function public.program_block_rules()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.kind not in ('fitness', 'focus') then
    raise exception 'program_block: unknown kind';
  end if;
  if new."startedAt" !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'program_block: startedAt must be YYYY-MM-DD';
  end if;
  if new.weeks < 1 or new.weeks > 12 then
    raise exception 'program_block: weeks must be 1 to 12';
  end if;
  if new.status is not null and new.status not in ('active', 'finished', 'paused', 'abandoned') then
    raise exception 'program_block: unknown status';
  end if;
  if pg_column_size(new.data) > 200000 then
    raise exception 'program_block: data too large';
  end if;
  -- Au plus 24 blocs par compte (le téléphone en garde autant).
  if tg_op = 'INSERT' and (select count(*) from public.program_blocks where "userId" = new."userId") >= 24 then
    raise exception 'program_block: at most 24 blocks';
  end if;
  return new;
end;
$$;

drop trigger if exists program_blocks_rules on public.program_blocks;
create trigger program_blocks_rules
  before insert or update on public.program_blocks
  for each row execute function public.program_block_rules();
-- <<< blocs-programme
