-- ============================================================================
-- Batch 1 Migration:
--   1. Deterministic XP ledger uniqueness guard
--   2. Resource Hub link persistence (url & description columns)
--   3. Privacy-safe public_portfolios table (zero email stored/exposed,
--      lowercase unique username, reserved words, https links, score trigger,
--      and connections-aware RLS backed by peer_connections)
-- ============================================================================

-- 1. Enforce unique deterministic XP award ledger keys per user
create unique index if not exists xp_transactions_user_ref_uidx
  on public.xp_transactions (user_id, ref_id);

-- 2. Support link-only community uploads on resources table
alter table if exists public.resources
  add column if not exists url text,
  add column if not exists description text;

-- 3. Public Portfolio Table (Read-only public route /u/:username; NO email stored)
create table if not exists public.public_portfolios (
  username text primary key,
  user_id uuid references auth.users on delete cascade not null unique,
  visibility text not null default 'private' check (visibility in ('private', 'connections', 'public')),
  name text not null,
  headline text,
  location text,
  target_role text,
  focus_domain text,
  proficiency text,
  bio text,
  open_to_opportunities boolean not null default false,
  github_url text,
  linkedin_url text,
  website_url text,
  skills jsonb not null default '[]'::jsonb,
  projects jsonb not null default '[]'::jsonb,
  badges jsonb not null default '[]'::jsonb,
  show_scores boolean not null default true,
  xp integer not null default 0,
  streak integer not null default 0,
  courses_completed integer not null default 0,
  assessments_passed integer,
  career_fit_score integer,
  updated_at timestamp with time zone not null default now()
);

-- Allow NULL assessments_passed on existing tables when show_scores is false
alter table if exists public.public_portfolios
  alter column assessments_passed drop not null,
  alter column assessments_passed drop default;

-- Unique case-insensitive username index
create unique index if not exists public_portfolios_username_lower_uidx
  on public.public_portfolios (lower(username));

-- Enforce allowed username format (3-32 chars, lowercase letters/digits/_/-), non-reserved handles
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

-- Enforce https:// only URLs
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

-- Null score columns BEFORE INSERT/UPDATE whenever show_scores is false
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

alter table public.public_portfolios enable row level security;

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

drop policy if exists "Users manage own portfolio" on public.public_portfolios;
create policy "Users manage own portfolio"
  on public.public_portfolios for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
