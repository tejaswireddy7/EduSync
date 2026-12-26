-- ============================================================================
-- Incremental Security Hardening for public_portfolios
-- Run this in Supabase SQL Editor if you already ran Batch 1 previously.
-- ============================================================================

-- 1. Nullable score columns & BEFORE INSERT/UPDATE trigger when show_scores is false
alter table if exists public.public_portfolios
  alter column assessments_passed drop not null,
  alter column assessments_passed drop default;

create or replace function public.enforce_public_portfolio_integrity()
returns trigger
language plpgsql
as $$
begin
  new.username := lower(trim(new.username));
  if new.show_scores is false then
    new.assessments_passed := null;
    new.career_fit_score := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_public_portfolio_integrity on public.public_portfolios;
create trigger trg_enforce_public_portfolio_integrity
  before insert or update on public.public_portfolios
  for each row execute function public.enforce_public_portfolio_integrity();

update public.public_portfolios
set assessments_passed = null,
    career_fit_score = null
where show_scores is false
  and (assessments_passed is not null or career_fit_score is not null);

-- 2. Unique case-insensitive username + allowed chars/length/reserved words
create unique index if not exists public_portfolios_username_lower_uidx
  on public.public_portfolios (lower(username));

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'public_portfolios_username_valid_chk'
  ) then
    alter table public.public_portfolios
      add constraint public_portfolios_username_valid_chk check (
        char_length(username) between 3 and 32
        and username ~ '^[a-z0-9](?:[a-z0-9_-]{1,30}[a-z0-9])$'
        and lower(username) not in (
          'admin', 'api', 'settings', 'u', 'login', 'signup', 'auth',
          'onboarding', 'profile', 'assessments', 'evaluation', 'resources',
          'chat', 'courses', 'dashboard', 'privacy', 'terms', 'help',
          'support', 'system', 'root', 'null', 'undefined', 'www',
          'static', 'assets'
        )
      );
  end if;
end $$;

-- 3. Enforce https:// only links
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'public_portfolios_urls_https_chk'
  ) then
    alter table public.public_portfolios
      add constraint public_portfolios_urls_https_chk check (
        (github_url is null or github_url ~* '^https://[^\\s/$.?#].[^\\s]*$')
        and (linkedin_url is null or linkedin_url ~* '^https://[^\\s/$.?#].[^\\s]*$')
        and (website_url is null or website_url ~* '^https://[^\\s/$.?#].[^\\s]*$')
      );
  end if;
end $$;

-- 4. Update RLS SELECT policy to enforce accepted peer_connections for 'connections' visibility
drop policy if exists "Public can view public portfolios without email" on public.public_portfolios;
create policy "Public can view public portfolios without email"
  on public.public_portfolios for select
  using (
    visibility = 'public'
    or auth.uid() = user_id
    or (
      visibility = 'connections'
      and auth.uid() is not null
      and exists (
        select 1
        from public.peer_connections pc
        where pc.status = 'accepted'
          and (
            (pc.sender_id = auth.uid() and pc.receiver_id = public_portfolios.user_id)
            or (pc.receiver_id = auth.uid() and pc.sender_id = public_portfolios.user_id)
          )
      )
    )
  );
