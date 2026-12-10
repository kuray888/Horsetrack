-- Ancienneté des comptes non réécrivable depuis l'app (audit du 2026-12-10).
-- À exécuter dans Supabase (SQL editor). Sans risque pour les abonnés : aucune
-- donnée modifiée, seulement deux triggers qui figent createdAt pour les
-- requêtes passées par l'API Supabase (auth.uid() non nul).
-- Avant : un ancien compte gratuit pouvait remettre rider_profiles."createdAt"
-- à maintenant, puis utiliser un code promo « comptes de moins de N jours ».

create or replace function public.protect_rider_profile_entitlements()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- auth.uid() n'est non-null que pour une requête passée par l'API Supabase
  -- (rôle authenticated, gouverné par RLS) — jamais pour la connexion directe
  -- DATABASE_URL/Prisma du backend, seule habilitée à modifier ces champs.
  if auth.uid() is not null then
    if tg_op = 'UPDATE' then
      -- Ancienneté du compte : lue par les codes promo « comptes récents »
      -- (maxAccountAgeDays). Modifiable, un ancien compte se rajeunissait.
      new."createdAt" := old."createdAt";
      new."subscriptionTier" := old."subscriptionTier";
      new."subscriptionStatus" := old."subscriptionStatus";
      new."trialEndsAt" := old."trialEndsAt";
      new."extraHorseSlots" := old."extraHorseSlots";
      new."revenuecatId" := old."revenuecatId";
      new."lastWebhookEventAt" := old."lastWebhookEventAt";
    elsif tg_op = 'INSERT' then
      new."createdAt" := now();
      new."subscriptionTier" := 'FREE';
      new."subscriptionStatus" := 'EXPIRED';
      new."trialEndsAt" := null;
      new."extraHorseSlots" := 0;
      new."revenuecatId" := null;
      new."lastWebhookEventAt" := null;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.protect_user_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and new.email is distinct from old.email then
    new.email := old.email;
  end if;
  -- Fenêtre de 30 jours du parrainage : calculée sur cette date.
  if auth.uid() is not null then
    new."createdAt" := old."createdAt";
  end if;
  return new;
end;
$$;

-- lifecycle_email_state : RLS aussi dans rls.sql (déjà active en prod).
alter table if exists public.lifecycle_email_state enable row level security;
revoke all on public.lifecycle_email_state from anon, authenticated;
