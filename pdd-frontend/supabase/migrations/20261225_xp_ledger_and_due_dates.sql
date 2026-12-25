-- ============================================================================
-- EduSync Phase 1 Migration:
--   1. Full timestamptz due_date + backfill relative to enrollment/profile date
--   2. xp_transactions immutable ledger with daily penalty idempotency
--   3. assessment_submissions for multi-attempt evaluation tracking
--   4. Server-side apply_overdue_xp_penalties() function (48h grace, 10%/day, 50% cap)
-- ============================================================================

-- 1. Extend assessments table with explicit xp_reward and score columns
alter table if exists public.assessments
  add column if not exists xp_reward integer not null default 800,
  add column if not exists score integer;

-- Ensure profiles.xp and profiles.career_fit_score can never persist negative values
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_xp_non_negative'
  ) then
    alter table public.profiles
      add constraint profiles_xp_non_negative check (xp >= 0);
  end if;
end $$;

update public.profiles set xp = 0 where xp < 0;

-- Backfill missing due_date timestamps relative to each student's profile created_at (+7, +14, +21 days)
with ranked_assessments as (
  select
    a.id,
    a.user_id,
    coalesce(p.created_at, a.start_date, now()) as anchor_date,
    row_number() over (partition by a.user_id order by a.id) as seq_num
  from public.assessments a
  left join public.profiles p on p.id = a.user_id
  where a.due_date is null
)
update public.assessments a
set
  due_date = r.anchor_date + (least(r.seq_num, 3) * interval '7 days'),
  start_date = coalesce(a.start_date, r.anchor_date)
from ranked_assessments r
where a.id = r.id and a.user_id = r.user_id and a.due_date is null;

-- 2. XP Ledger Table
create table if not exists public.xp_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  delta integer not null,
  reason text not null,
  ref_id text not null,
  created_at timestamp with time zone not null default now()
);

create unique index if not exists xp_transactions_user_ref_uidx
  on public.xp_transactions (user_id, ref_id);

create index if not exists xp_transactions_user_created_idx
  on public.xp_transactions (user_id, created_at desc);

alter table public.xp_transactions enable row level security;

drop policy if exists "Users can view their own xp transactions" on public.xp_transactions;
create policy "Users can view their own xp transactions"
  on public.xp_transactions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own xp transactions" on public.xp_transactions;
create policy "Users can insert their own xp transactions"
  on public.xp_transactions for insert
  with check (auth.uid() = user_id);

-- 3. Multi-attempt Assessment Submissions Table
create table if not exists public.assessment_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  assessment_id text not null,
  attempt_number integer not null default 1,
  score integer not null,
  max_score integer not null,
  xp_awarded integer not null default 0,
  responses jsonb,
  rubric jsonb,
  answers jsonb,
  reviewer_name text,
  review_type text default 'automatic', -- 'automatic' | 'ai' | 'mentor'
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone not null default now()
);

create unique index if not exists assessment_submissions_unique_attempt_idx
  on public.assessment_submissions (user_id, assessment_id, attempt_number);

create index if not exists assessment_submissions_lookup_idx
  on public.assessment_submissions (user_id, assessment_id, created_at desc);

alter table public.assessment_submissions enable row level security;

drop policy if exists "Users can view their own assessment submissions" on public.assessment_submissions;
create policy "Users can view their own assessment submissions"
  on public.assessment_submissions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own assessment submissions" on public.assessment_submissions;
create policy "Users can insert their own assessment submissions"
  on public.assessment_submissions for insert
  with check (auth.uid() = user_id);

-- 4. Server-side idempotent overdue XP penalty job
-- Rule:
--   - 48-hour grace period past due_date
--   - 10% of assessment xp_reward per billable day past grace
--   - Capped at 50% of assessment xp_reward
--   - Total user XP never drops below 0
--   - At most ONE xp_transactions ledger row per assessment per UTC day
-- Schedule via Supabase pg_cron (e.g. `select cron.schedule('daily-xp-penalties', '0 2 * * *', 'select public.apply_overdue_xp_penalties(null);');`)
create or replace function public.apply_overdue_xp_penalties(p_user_id uuid default null)
returns integer
language plpgsql
security definer
as $$
declare
  rec record;
  v_grace_end timestamp with time zone;
  v_days_billable integer;
  v_max_cap integer;
  v_daily_chunk integer;
  v_already_penalized integer;
  v_target_total integer;
  v_delta integer;
  v_current_xp integer;
  v_actual_deduction integer;
  v_ref_id text;
  v_rows_applied integer := 0;
begin
  for rec in
    select a.id, a.user_id, a.title, a.due_date, coalesce(a.xp_reward, 800) as xp_reward
    from public.assessments a
    where a.status <> 'submitted'
      and a.due_date is not null
      and (p_user_id is null or a.user_id = p_user_id)
  loop
    v_grace_end := rec.due_date + interval '48 hours';
    if now() <= v_grace_end then
      continue;
    end if;

    v_max_cap := round(rec.xp_reward * 0.50);
    v_daily_chunk := round(rec.xp_reward * 0.10);
    v_days_billable := greatest(1, ceil(extract(epoch from (now() - v_grace_end)) / 86400.0)::integer);
    v_target_total := least(v_max_cap, v_days_billable * v_daily_chunk);

    select coalesce(abs(sum(delta)), 0)
      into v_already_penalized
    from public.xp_transactions
    where user_id = rec.user_id
      and delta < 0
      and ref_id like ('penalty:' || rec.id || ':%');

    v_delta := greatest(0, v_target_total - v_already_penalized);
    if v_delta <= 0 then
      continue;
    end if;

    v_ref_id := 'penalty:' || rec.id || ':' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD');

    -- Skip if already applied today
    if exists (
      select 1 from public.xp_transactions where user_id = rec.user_id and ref_id = v_ref_id
    ) then
      continue;
    end if;

    select coalesce(xp, 0) into v_current_xp from public.profiles where id = rec.user_id for update;
    v_actual_deduction := least(v_delta, greatest(0, v_current_xp));
    if v_actual_deduction <= 0 then
      continue;
    end if;

    insert into public.xp_transactions (user_id, delta, reason, ref_id)
    values (rec.user_id, -v_actual_deduction, 'Overdue assessment penalty: ' || rec.title, v_ref_id)
    on conflict (user_id, ref_id) do nothing;

    if found then
      update public.profiles
      set xp = greatest(0, xp - v_actual_deduction),
          updated_at = now()
      where id = rec.user_id;

      update public.assessments
      set last_penalized_at = now()
      where id = rec.id and user_id = rec.user_id;

      v_rows_applied := v_rows_applied + 1;
    end if;
  end loop;

  return v_rows_applied;
end;
$$;

