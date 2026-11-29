-- E-mails de cycle de vie (audit du 2026-11-29) : état d'envoi et désinscription.
-- À exécuter dans Supabase AVANT de déployer l'API qui lit cette table, puis
-- allumer LIFECYCLE_EMAILS_ENABLED=true (sinon la route ne fait rien).
-- Backend seulement : RLS activée, aucune politique, donc aucun accès client.

create table if not exists public.lifecycle_email_state (
  "userId" text primary key references public.users(id) on delete cascade,
  sent text[] not null default '{}',
  "optedOutAt" timestamptz,
  "updatedAt" timestamptz not null default now()
);

alter table public.lifecycle_email_state enable row level security;
revoke all on public.lifecycle_email_state from anon, authenticated;
