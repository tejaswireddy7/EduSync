-- ============================================================================
-- EduSync Onboarding & Personalised Learning Plan Schema + Taxonomy Seed
-- Tables:
--   1. skills (id, name, category)
--   2. role_skills (role, skill_id, required_level, weight)
--   3. survey_responses (user_id, answers jsonb, version, completed_at)
--   4. user_skills (user_id, skill_id, level 0-3, source, updated_at)
--   5. learning_plans (id, user_id, status, target_date, hours_per_week, created_at, version)
--   6. plan_items (id, plan_id, course_id, order, start_date, end_date, reason, status)
-- ============================================================================

-- 1. Skills Taxonomy
create table if not exists public.skills (
  id text primary key,
  name text not null,
  category text not null check (category in ('Frontend', 'Backend', 'Data & AI', 'Mobile', 'Design', 'DevOps', 'Fundamentals'))
);

insert into public.skills (id, name, category) values
  ('html', 'HTML & Semantic Markup', 'Frontend'),
  ('css_layout', 'CSS Layout (Flexbox & Grid)', 'Frontend'),
  ('javascript', 'JavaScript & DOM', 'Frontend'),
  ('typescript', 'TypeScript', 'Frontend'),
  ('react', 'React & Component State', 'Frontend'),
  ('tailwind', 'Tailwind CSS & Styling Systems', 'Frontend'),
  ('nextjs', 'Next.js & Server Rendering', 'Frontend'),
  ('testing_a11y', 'Testing & Web Accessibility', 'Frontend'),
  ('web_perf', 'Web Performance & Core Web Vitals', 'Frontend'),
  ('git', 'Git & GitHub Workflows', 'Fundamentals'),
  ('http_apis', 'HTTP & REST API Design', 'Backend'),
  ('nodejs', 'Node.js & Express', 'Backend'),
  ('sql', 'SQL & Relational Modeling', 'Backend'),
  ('postgres', 'PostgreSQL & Indexing', 'Backend'),
  ('caching_queues', 'Redis Caching & Message Queues', 'Backend'),
  ('distributed_sys', 'Distributed Systems & Architecture', 'Backend'),
  ('docker_k8s', 'Docker & Containers', 'DevOps'),
  ('ci_cd', 'CI/CD & Cloud Deployment', 'DevOps'),
  ('linux_net', 'Linux & Networking Basics', 'DevOps'),
  ('python', 'Python Programming', 'Data & AI'),
  ('pandas_numpy', 'Pandas, NumPy & Data Cleaning', 'Data & AI'),
  ('stats_prob', 'Statistics & Probability', 'Data & AI'),
  ('data_viz', 'Data Visualization & Dashboards', 'Data & AI'),
  ('pytorch_dl', 'Neural Networks & PyTorch', 'Data & AI'),
  ('nlp_llm', 'NLP, Transformers & LLMs', 'Data & AI'),
  ('mlops', 'MLOps & Model Serving', 'Data & AI'),
  ('react_native', 'React Native & Expo', 'Mobile'),
  ('mobile_nav', 'Mobile Navigation & Gestures', 'Mobile'),
  ('native_device', 'Native APIs & Performance', 'Mobile'),
  ('ui_visual', 'Visual Hierarchy & Typography', 'Design'),
  ('ux_research', 'User Flows & Wireframing', 'Design'),
  ('design_systems', 'Design Systems & Tokens', 'Design')
on conflict (id) do update set name = excluded.name, category = excluded.category;

-- 2. Role -> Required Skills Mapping (required_level 0-3, weight 0.5-2.0)
create table if not exists public.role_skills (
  role text not null,
  skill_id text not null references public.skills(id) on delete cascade,
  required_level integer not null check (required_level between 0 and 3),
  weight numeric(3,2) not null default 1.00,
  primary key (role, skill_id)
);

insert into public.role_skills (role, skill_id, required_level, weight) values
  -- Frontend Developer (10 skills)
  ('Frontend Developer', 'html', 3, 1.30),
  ('Frontend Developer', 'css_layout', 3, 1.40),
  ('Frontend Developer', 'javascript', 3, 1.60),
  ('Frontend Developer', 'git', 2, 1.10),
  ('Frontend Developer', 'react', 3, 1.70),
  ('Frontend Developer', 'tailwind', 2, 1.15),
  ('Frontend Developer', 'typescript', 2, 1.40),
  ('Frontend Developer', 'http_apis', 2, 1.10),
  ('Frontend Developer', 'testing_a11y', 2, 1.05),
  ('Frontend Developer', 'nextjs', 2, 1.00),

  -- Backend Developer
  ('Backend Developer', 'http_apis', 3, 1.50),
  ('Backend Developer', 'nodejs', 3, 1.60),
  ('Backend Developer', 'sql', 3, 1.50),
  ('Backend Developer', 'postgres', 2, 1.35),
  ('Backend Developer', 'git', 2, 1.10),
  ('Backend Developer', 'caching_queues', 2, 1.20),
  ('Backend Developer', 'docker_k8s', 2, 1.25),
  ('Backend Developer', 'distributed_sys', 2, 1.15),

  -- Full-Stack Developer
  ('Full-Stack Developer', 'html', 2, 1.10),
  ('Full-Stack Developer', 'css_layout', 2, 1.10),
  ('Full-Stack Developer', 'javascript', 3, 1.50),
  ('Full-Stack Developer', 'typescript', 2, 1.30),
  ('Full-Stack Developer', 'react', 3, 1.50),
  ('Full-Stack Developer', 'nodejs', 3, 1.50),
  ('Full-Stack Developer', 'sql', 2, 1.35),
  ('Full-Stack Developer', 'http_apis', 3, 1.40),
  ('Full-Stack Developer', 'docker_k8s', 2, 1.00),
  ('Full-Stack Developer', 'git', 2, 1.10),

  -- Data Analyst
  ('Data Analyst', 'python', 2, 1.40),
  ('Data Analyst', 'sql', 3, 1.65),
  ('Data Analyst', 'pandas_numpy', 3, 1.60),
  ('Data Analyst', 'stats_prob', 3, 1.50),
  ('Data Analyst', 'data_viz', 3, 1.55),
  ('Data Analyst', 'git', 1, 0.90),

  -- ML/AI Engineer
  ('ML/AI Engineer', 'python', 3, 1.60),
  ('ML/AI Engineer', 'pandas_numpy', 3, 1.40),
  ('ML/AI Engineer', 'stats_prob', 3, 1.45),
  ('ML/AI Engineer', 'pytorch_dl', 3, 1.70),
  ('ML/AI Engineer', 'nlp_llm', 2, 1.40),
  ('ML/AI Engineer', 'mlops', 2, 1.20),
  ('ML/AI Engineer', 'git', 2, 1.00),

  -- Mobile Developer
  ('Mobile Developer', 'javascript', 3, 1.40),
  ('Mobile Developer', 'react', 2, 1.35),
  ('Mobile Developer', 'react_native', 3, 1.75),
  ('Mobile Developer', 'mobile_nav', 3, 1.45),
  ('Mobile Developer', 'native_device', 2, 1.30),
  ('Mobile Developer', 'http_apis', 2, 1.15),
  ('Mobile Developer', 'git', 2, 1.05),

  -- UI/UX Designer
  ('UI/UX Designer', 'ui_visual', 3, 1.65),
  ('UI/UX Designer', 'ux_research', 3, 1.55),
  ('UI/UX Designer', 'design_systems', 3, 1.60),
  ('UI/UX Designer', 'css_layout', 2, 1.20),
  ('UI/UX Designer', 'tailwind', 2, 1.15),
  ('UI/UX Designer', 'testing_a11y', 2, 1.25),

  -- DevOps
  ('DevOps', 'linux_net', 3, 1.60),
  ('DevOps', 'docker_k8s', 3, 1.75),
  ('DevOps', 'ci_cd', 3, 1.65),
  ('DevOps', 'git', 3, 1.30),
  ('DevOps', 'http_apis', 2, 1.10),
  ('DevOps', 'distributed_sys', 2, 1.30)
on conflict (role, skill_id) do update
  set required_level = excluded.required_level,
      weight = excluded.weight;

-- 3. Survey Responses
create table if not exists public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  answers jsonb not null,
  version integer not null default 1,
  completed_at timestamp with time zone,
  updated_at timestamp with time zone not null default now(),
  unique (user_id, version)
);

alter table public.survey_responses enable row level security;

drop policy if exists "Users manage own survey responses" on public.survey_responses;
create policy "Users manage own survey responses"
  on public.survey_responses for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. User Skills (0=New to me, 1=Learning, 2=Comfortable, 3=Could teach it)
create table if not exists public.user_skills (
  user_id uuid references auth.users on delete cascade not null,
  skill_id text not null references public.skills(id) on delete cascade,
  level integer not null check (level between 0 and 3),
  source text not null check (source in ('self', 'placement', 'assessment')),
  updated_at timestamp with time zone not null default now(),
  primary key (user_id, skill_id)
);

alter table public.user_skills enable row level security;

drop policy if exists "Users manage own skill levels" on public.user_skills;
create policy "Users manage own skill levels"
  on public.user_skills for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Learning Plans
create table if not exists public.learning_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  target_role text not null,
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'completed')),
  target_date timestamp with time zone,
  hours_per_week numeric(4,1) not null default 5,
  preferred_days jsonb not null default '[]'::jsonb,
  preferred_times jsonb not null default '[]'::jsonb,
  session_minutes integer not null default 30,
  created_at timestamp with time zone not null default now(),
  version integer not null default 1
);

create index if not exists learning_plans_user_idx
  on public.learning_plans (user_id, created_at desc);

alter table public.learning_plans enable row level security;

drop policy if exists "Users manage own learning plans" on public.learning_plans;
create policy "Users manage own learning plans"
  on public.learning_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Plan Items
create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid references public.learning_plans(id) on delete cascade not null,
  course_id text not null,
  course_title text not null,
  milestone text not null,
  "order" integer not null,
  start_date timestamp with time zone,
  end_date timestamp with time zone,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'tested_out'))
);

create index if not exists plan_items_plan_order_idx
  on public.plan_items (plan_id, "order" asc);

alter table public.plan_items enable row level security;

drop policy if exists "Users manage own plan items" on public.plan_items;
create policy "Users manage own plan items"
  on public.plan_items for all
  using (
    exists (
      select 1 from public.learning_plans lp
      where lp.id = plan_items.plan_id and lp.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.learning_plans lp
      where lp.id = plan_items.plan_id and lp.user_id = auth.uid()
    )
  );
