-- ==========================================
-- Skillora / EduSync Supabase Database Schema
-- ==========================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROFILES Table (Extends Supabase Auth users)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  name text,
  email text,
  focus_domain text default 'Mobile',
  proficiency text default 'Beginner',
  learning_hours integer default 5,
  streak integer default 0,
  courses_completed integer default 0,
  career_fit_score integer default 0,
  xp integer default 0,
  last_survey_date timestamp with time zone,
  last_active_date timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Row Level Security (RLS) for Profiles
alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile" 
  on public.profiles for select 
  using (auth.role() = 'authenticated');

-- Trigger to sync auth users to public profiles table automatically on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name, email, focus_domain, proficiency, learning_hours, streak, courses_completed, career_fit_score, xp)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    'Mobile',
    'Beginner',
    5,
    1,
    0,
    0,
    100
  )
  on conflict (id) do update
  set email = excluded.email,
      name = coalesce(excluded.name, public.profiles.name);
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" 
  on public.profiles for update 
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile" 
  on public.profiles for insert 
  with check (auth.uid() = id);

-- 2. COURSES Table (All learning pathway courses)
create table if not exists public.courses (
  id serial primary key,
  title text not null,
  subject text not null,
  progress integer default 0,
  time text not null,
  difficulty text not null, -- Beginner, Intermediate, Advanced
  ai boolean default false,
  colors text[] not null,
  url text,
  focus_domain text not null -- Frontend, Backend, Mobile, AI
);

alter table public.courses enable row level security;
drop policy if exists "Anyone can view courses" on public.courses;
create policy "Anyone can view courses" on public.courses for select using (true);

-- 3. RESOURCES Table
create table if not exists public.resources (
  id text primary key,
  title text not null,
  subject text not null,
  level text not null,
  type text not null,
  rating numeric(3, 1) default 4.5,
  downloads integer default 0,
  trending boolean default false,
  author text default 'EduSync AI Coach',
  focus_domain text not null,
  course_title text,
  file_name text,
  file_type text,
  file_content text,
  user_id uuid references auth.users on delete cascade
);

alter table public.resources enable row level security;
drop policy if exists "Anyone can view resources" on public.resources;
create policy "Anyone can view resources" on public.resources for select using (true);

drop policy if exists "Authenticated users can insert resources" on public.resources;
drop policy if exists "Anyone can insert resources" on public.resources;
create policy "Anyone can insert resources" on public.resources for insert with check (true);

drop policy if exists "Authenticated users can delete resources" on public.resources;
drop policy if exists "Anyone can delete resources" on public.resources;
create policy "Anyone can delete resources" on public.resources for delete using (auth.uid() = user_id OR user_id IS NULL);

-- 4. MILESTONES Table
create table if not exists public.milestones (
  id serial primary key,
  title text not null,
  description text not null,
  status text not null, -- completed, active, locked
  focus_domain text not null
);

alter table public.milestones enable row level security;
drop policy if exists "Anyone can view milestones" on public.milestones;
create policy "Anyone can view milestones" on public.milestones for select using (true);

-- 5. ASSESSMENTS Table (User-specific assessments)
create table if not exists public.assessments (
  id text not null,
  user_id uuid references auth.users on delete cascade not null,
  title text not null,
  type text not null,
  subject text not null,
  difficulty text not null,
  deadline text not null,
  skills text[] not null,
  progress integer default 0,
  status text not null, -- open, in-progress, submitted
  questions jsonb,
  responses jsonb,
  start_date timestamp with time zone,
  due_date timestamp with time zone,
  last_penalized_at timestamp with time zone,
  primary key (id, user_id)
);

alter table public.assessments enable row level security;
drop policy if exists "Users can query their own assessments" on public.assessments;
create policy "Users can query their own assessments" on public.assessments for select using (auth.uid() = user_id);
drop policy if exists "Users can modify their own assessments" on public.assessments;
create policy "Users can modify their own assessments" on public.assessments for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own assessments" on public.assessments;
create policy "Users can update their own assessments" on public.assessments for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own assessments" on public.assessments;
create policy "Users can delete their own assessments" on public.assessments for delete using (auth.uid() = user_id);


-- 6. CONTACTS Table
create table if not exists public.contacts (
  id text primary key,
  name text not null,
  role text not null,
  initials text not null,
  online boolean default false,
  last text,
  unread integer default 0,
  colors text[] not null,
  focus_domain text not null
);

alter table public.contacts enable row level security;
drop policy if exists "Anyone can view contacts" on public.contacts;
create policy "Anyone can view contacts" on public.contacts for select using (true);

-- 7. MESSAGES Table (User messages)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  contact_id text references public.contacts(id) on delete cascade not null,
  "from" text not null, -- me, them
  text text not null,
  created_at timestamp with time zone default now()
);

alter table public.messages enable row level security;
drop policy if exists "Users can view their own messages" on public.messages;
create policy "Users can view their own messages" on public.messages for select using (auth.uid() = user_id);
drop policy if exists "Users can insert their own messages" on public.messages;
create policy "Users can insert their own messages" on public.messages for insert with check (auth.uid() = user_id);

-- 8. EVALUATIONS Table (Grading sheets)
create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  assessment_id text not null,
  assessment_title text not null,
  score integer not null,
  max_score integer not null,
  mentor text not null,
  ai_feedback text not null,
  rubric jsonb not null,
  answers jsonb not null,
  subjects jsonb not null,
  percentile_rank text not null
);

alter table public.evaluations enable row level security;
drop policy if exists "Users can view their own evaluations" on public.evaluations;
create policy "Users can view their own evaluations" on public.evaluations for select using (auth.uid() = user_id);
drop policy if exists "Users can insert/update their own evaluations" on public.evaluations;
create policy "Users can insert/update their own evaluations" on public.evaluations for insert with check (auth.uid() = user_id);

-- 9. CAREER SUGGESTIONS Table
create table if not exists public.career_suggestions (
  id serial primary key,
  focus_domain text not null,
  role text not null,
  match integer not null,
  skills text[] not null
);

alter table public.career_suggestions enable row level security;
drop policy if exists "Anyone can view career suggestions" on public.career_suggestions;
create policy "Anyone can view career suggestions" on public.career_suggestions for select using (true);

-- Dropped tables as requested by user
drop table if exists public.performance_trends cascade;
drop table if exists public.weak_areas cascade;
drop table if exists public.grievances cascade;


-- ==========================================
-- SEED DATA INSERTS
-- ==========================================

-- Courses
insert into public.courses (title, subject, progress, time, difficulty, ai, colors, url, focus_domain) values
('HTML5, CSS3, & Modern Grid', 'Web Basics', 0, '5 hrs 22 mins', 'Beginner', true, array['#6366f1', '#818cf8'], 'https://www.youtube.com/embed/a_iQb1lnAEQ', 'Frontend'),
('JavaScript Fundamentals & DOM', 'JS Core', 0, '3 hrs 27 mins', 'Beginner', false, array['#f59e0b', '#fbbf24'], 'https://www.youtube.com/embed/PkZNo7MFNFg', 'Frontend'),
('Intro to React & Component States', 'React Framework', 0, '5 hrs 6 mins', 'Beginner', true, array['#0ea5e9', '#38bdf8'], 'https://www.youtube.com/embed/DLX62G4lc44', 'Frontend'),
('React Router & Global Context', 'React Architecture', 0, '9 hrs 45 mins', 'Intermediate', true, array['#6366f1', '#818cf8'], 'https://www.youtube.com/embed/nDGA3km5He4', 'Frontend'),
('Tailwind CSS & Responsive Layouts', 'Styling Systems', 0, '4 hrs 12 mins', 'Intermediate', false, array['#0d9488', '#2dd4bf'], 'https://www.youtube.com/embed/ft30zcMlFao', 'Frontend'),
('TypeScript Essentials for Web', 'Typed Systems', 0, '4 hrs 46 mins', 'Intermediate', true, array['#2563eb', '#60a5fa'], 'https://www.youtube.com/embed/30LWjhZzg50', 'Frontend'),
('Next.js 14 App Router Mastery', 'Production Frameworks', 0, '3 hrs 26 mins', 'Advanced', true, array['#6366f1', '#818cf8'], 'https://www.youtube.com/embed/wm5gMKuwSYk', 'Frontend'),
('Web Performance & Core Web Vitals', 'Performance', 0, '4 hrs 6 mins', 'Advanced', false, array['#0d9488', '#2dd4bf'], 'https://www.youtube.com/embed/keTcXT145CI', 'Frontend'),
('Module Federation & Micro-Frontends', 'Web Architecture', 0, '3 hrs 8 mins', 'Advanced', true, array['#2563eb', '#60a5fa'], 'https://www.youtube.com/embed/lKKsjpH09dU', 'Frontend'),

('Intro to Node.js & REST API', 'JS Server', 0, '8 hrs 17 mins', 'Beginner', true, array['#16a34a', '#4ade80'], 'https://www.youtube.com/embed/Oe421EPjeBE', 'Backend'),
('SQL Fundamentals & Relational DBs', 'Databases', 0, '3 hrs 10 mins', 'Beginner', false, array['#0f172a', '#334155'], 'https://www.youtube.com/embed/7S_tz1z_5bA', 'Backend'),
('Basics of Routing & HTTP Methods', 'Networking', 0, '5 hrs 9 mins', 'Beginner', true, array['#db2777', '#f472b6'], 'https://www.youtube.com/embed/2JYT5f2isg4', 'Backend'),
('Java Spring Boot Microservices', 'Enterprise Java', 0, '6 hrs 7 mins', 'Intermediate', true, array['#6366f1', '#818cf8'], 'https://www.youtube.com/embed/mPPhcU7oWDU', 'Backend'),
('PostgreSQL Queries & Optimization', 'Databases', 0, '4 hrs 20 mins', 'Intermediate', false, array['#0d9488', '#2dd4bf'], 'https://www.youtube.com/embed/qw--VYLpxG4', 'Backend'),
('Redis Caching & Task Queues', 'Performance', 0, '4 hrs 24 mins', 'Intermediate', true, array['#2563eb', '#60a5fa'], 'https://www.youtube.com/embed/IJkYipYNEtI', 'Backend'),
('Distributed Systems & Scalability', 'System Design', 0, '4 hrs 11 mins', 'Advanced', true, array['#6366f1', '#818cf8'], 'https://www.youtube.com/embed/C842vFY5kRo', 'Backend'),
('Docker & Kubernetes Orchestration', 'DevOps', 0, '7 hrs 30 mins', 'Advanced', false, array['#0ea5e9', '#38bdf8'], 'https://www.youtube.com/embed/rjjES5IsPdg', 'Backend'),
('Go Concurrency & Channels Deep-Dive', 'Backend Go', 0, '9 hrs 33 mins', 'Advanced', true, array['#0d9488', '#2dd4bf'], 'https://www.youtube.com/embed/un6ZyFkqFKo', 'Backend'),

('React Native & Expo Ecosystem', 'Cross-Platform', 0, '4 hrs 24 mins', 'Beginner', true, array['#6366f1', '#818cf8'], 'https://www.youtube.com/embed/sm5Y7Vtuihg', 'Mobile'),
('Flexbox Layouts in Mobile Screens', 'UI Design', 0, '3 hrs 7 mins', 'Beginner', false, array['#ec4899', '#f472b6'], 'https://www.youtube.com/embed/pKpnpMjtXnY', 'Mobile'),
('Navigation Containers & Tabs', 'App Flow', 0, '3 hrs 28 mins', 'Beginner', true, array['#2563eb', '#60a5fa'], 'https://www.youtube.com/embed/9UKCv9T_rIo', 'Mobile'),
('Advanced React Navigation v6', 'App Flow', 0, '3 hrs 10 mins', 'Intermediate', true, array['#6366f1', '#818cf8'], 'https://www.youtube.com/embed/QpfAyQgphgw', 'Mobile'),
('Native Features: Camera, GPS & Audio', 'Hardware APIs', 0, '4 hrs 6 mins', 'Intermediate', false, array['#0d9488', '#2dd4bf'], 'https://www.youtube.com/embed/yrTuC5pXqbU', 'Mobile'),
('State Management in Native Apps', 'Data Flow', 0, '3 hrs 6 mins', 'Intermediate', true, array['#f59e0b', '#fbbf24'], 'https://www.youtube.com/embed/bbkBuqC1rU4', 'Mobile'),
('SwiftUI Mastery for iOS Platforms', 'Native iOS', 0, '3 hrs 57 mins', 'Advanced', true, array['#f97316', '#fdba74'], 'https://www.youtube.com/embed/-VC3hIEL7eQ', 'Mobile'),
('Kotlin & Android Jetpack UI', 'Native Android', 0, '5 hrs 23 mins', 'Advanced', false, array['#0d9488', '#2dd4bf'], 'https://www.youtube.com/embed/WT9-4DXUqsM', 'Mobile'),
('Native Bridges & Performance Tuning', 'Advanced Core', 0, '7 hrs 19 mins', 'Advanced', true, array['#2563eb', '#60a5fa'], 'https://www.youtube.com/embed/v8i1IaZ1E94', 'Mobile'),

('Python Fundamentals & Packages', 'Python Dev', 0, '6 hrs 14 mins', 'Beginner', true, array['#2563eb', '#60a5fa'], 'https://www.youtube.com/embed/_uQrJ0TkZlc', 'AI'),
('Pandas & Numpy Data Wrangling', 'Data Prep', 0, '4 hrs 22 mins', 'Beginner', false, array['#0d9488', '#2dd4bf'], 'https://www.youtube.com/embed/r-uOLxNrNk8', 'AI'),
('Basic Statistics & Probability', 'Math Foundations', 0, '8 hrs 15 mins', 'Beginner', true, array['#a855f7', '#c084fc'], 'https://www.youtube.com/embed/xxpc-HPKN28', 'AI'),
('Neural Networks with PyTorch', 'Deep Learning', 0, '25 hrs 37 mins', 'Intermediate', true, array['#6366f1', '#818cf8'], 'https://www.youtube.com/embed/V_xro1bcAuA', 'AI'),
('Natural Language Processing (NLP)', 'AI Focus', 0, '3 hrs 3 mins', 'Intermediate', false, array['#db2777', '#f472b6'], 'https://www.youtube.com/embed/dIUTsFT2MeQ', 'AI'),
('Data Visualization with Recharts', 'Data Presenting', 0, '11 hrs 45 mins', 'Intermediate', true, array['#0ea5e9', '#38bdf8'], 'https://www.youtube.com/embed/2LhoCfjm8R4', 'AI'),
('Fine-Tuning Generative AI Models', 'LLM Systems', 0, '3 hrs 29 mins', 'Advanced', true, array['#a855f7', '#c084fc'], 'https://www.youtube.com/embed/9Ge0sMm65jo', 'AI'),
('MLOps: CI/CD Pipeline for Models', 'AI DevOps', 0, '5 hrs 28 mins', 'Advanced', false, array['#0d9488', '#2dd4bf'], 'https://www.youtube.com/embed/tVskbekONlw', 'AI'),
('Transformer Architectures & Attention', 'Neural Science', 0, '3 hrs 48 mins', 'Advanced', true, array['#2563eb', '#60a5fa'], 'https://www.youtube.com/embed/wjZofJX0v4M', 'AI')
on conflict do nothing;

-- Resources
insert into public.resources (id, title, subject, level, type, rating, downloads, trending, author, focus_domain) values
('res_1', 'Interactive CSS Flexbox Playground', 'Web Basics', 'Beginner', 'Notes', 4.9, 5200, true, 'EduSync AI Coach', 'Frontend'),
('res_4', 'System Design Interview Cheat Sheet', 'System Design', 'Advanced', 'PDF', 4.9, 9800, true, 'EduSync AI Coach', 'Backend')
on conflict do nothing;

-- Milestones
insert into public.milestones (title, description, status, focus_domain) values
('UI/UX Master', 'Design a fully responsive 3-column dashboard grid', 'active', 'Frontend'),
('Component Architect', 'Refactor global state using TypeScript structures', 'locked', 'Frontend'),
('Federation Lead', 'Launch micro-frontends with perfect Web Vitals', 'locked', 'Frontend'),
('REST Designer', 'Build full CRUD REST API endpoints with Express', 'active', 'Backend'),
('Docker Deployer', 'Deploy localized database containers and Redis caching', 'locked', 'Backend'),
('Kubernetes Master', 'Launch enterprise microservice clusters', 'locked', 'Backend'),
('Expo Pioneer', 'Boot an interactive Expo application in the emulator', 'active', 'Mobile'),
('Hardware Orchestrator', 'Access live location maps and camera APIs', 'locked', 'Mobile'),
('Performance Engineer', 'Deploy native Bridges and minimize bundle weight', 'locked', 'Mobile'),
('Data Analyst', 'Filter, clean, and visualize 50k rows using Pandas', 'active', 'AI'),
('PyTorch Builder', 'Train a custom MLP classifier on localized inputs', 'locked', 'AI'),
('MLOps Architect', 'Deploy high-volume LLM API endpoints to public cloud', 'locked', 'AI')
on conflict do nothing;

-- Contacts
insert into public.contacts (id, name, role, initials, online, last, unread, colors, focus_domain) values
('c1', 'Priya M.', 'Mentor · Mobile Expert', 'PM', true, 'Welcome to the Mobile track! 👋', 1, array['#6366f1', '#818cf8'], 'Mobile'),
('c2', 'Rohit K.', 'Peer · Mobile Dev', 'RK', true, 'Let''s study Mobile together! 📚', 0, array['#0ea5e9', '#38bdf8'], 'Mobile'),
('c3', 'Anjali S.', 'Peer · Mobile Intern', 'AS', false, 'Hey! Ready to learn?', 0, array['#0d9488', '#2dd4bf'], 'Mobile'),
('c4', 'Karan T.', 'Career Coach', 'KT', true, 'Happy to guide your career path!', 0, array['#f59e0b', '#fbbf24'], 'Mobile'),
('c5', 'Devika R.', 'Peer · Mobile Enthusiast', 'DR', false, 'Glad to connect!', 0, array['#a855f7', '#c084fc'], 'Mobile')
on conflict do nothing;

-- Career Suggestions
insert into public.career_suggestions (focus_domain, role, match, skills) values
('Frontend', 'UI/UX Front-end Architect', 95, array['React', 'HTML5/CSS3', 'Design Systems']),
('Frontend', 'Web Application Lead', 88, array['TypeScript', 'Next.js', 'Redux']),
('Frontend', 'Product Developer', 82, array['Core JS', 'Tailwind', 'Responsive Design']),
('Backend', 'Senior Backend Engineer', 94, array['Node.js', 'Express', 'SQL & APIs']),
('Backend', 'System & DB Architect', 88, array['Prisma', 'PostgreSQL', 'Caching']),
('Backend', 'Cloud Operations Specialist', 81, array['Docker', 'Deploy', 'System Design']),
('Mobile', 'iOS & Android App Dev', 94, array['React Native', 'Expo Ecosystem', 'Flexbox']),
('Mobile', 'Cross-Platform Architect', 87, array['Hardware APIs', 'Kotlin/Swift', 'Navigation']),
('Mobile', 'Mobile Interface Designer', 80, array['App Store Deploy', 'UI Frameworks', 'Bridges']),
('AI', 'Machine Learning Engineer', 96, array['Python Dev', 'Math Models', 'PyTorch']),
('AI', 'Data Science Researcher', 88, array['Pandas/Numpy', 'Stats & Math', 'Data Prep']),
('AI', 'NLP & LLM Specialist', 81, array['Attention Models', 'Transformers', 'Data Wrangling'])
on conflict do nothing;



-- ==========================================
-- 13. PEER CONNECTIONS Table
-- ==========================================
create table if not exists public.peer_connections (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references auth.users on delete cascade not null,
  receiver_id uuid references auth.users on delete cascade not null,
  status text not null default 'pending', -- 'pending', 'accepted', 'rejected'
  created_at timestamp with time zone default now(),
  unique(sender_id, receiver_id)
);

-- ==========================================
-- 14. PEER CONVERSATIONS Table
-- ==========================================
create table if not exists public.peer_conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default now()
);

-- ==========================================
-- 15. PEER CONVERSATION PARTICIPANTS Table
-- ==========================================
create table if not exists public.peer_conversation_participants (
  conversation_id uuid references public.peer_conversations(id) on delete cascade not null,
  user_id uuid references auth.users on delete cascade not null,
  primary key (conversation_id, user_id)
);

-- ==========================================
-- 16. PEER MESSAGES Table
-- ==========================================
create table if not exists public.peer_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.peer_conversations(id) on delete cascade not null,
  sender_id uuid references auth.users on delete cascade not null,
  message text not null,
  created_at timestamp with time zone default now(),
  is_read boolean default false
);

-- ==========================================
-- ENABLE ROW LEVEL SECURITY (RLS)
-- ==========================================
alter table public.peer_connections enable row level security;
alter table public.peer_conversations enable row level security;
alter table public.peer_conversation_participants enable row level security;
alter table public.peer_messages enable row level security;

-- ==========================================
-- ROW LEVEL SECURITY POLICIES
-- ==========================================

-- Peer Connections Policies
drop policy if exists "Users can view connections they are involved in" on public.peer_connections;
create policy "Users can view connections they are involved in" on public.peer_connections
  for select using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "Users can insert connection requests" on public.peer_connections;
create policy "Users can insert connection requests" on public.peer_connections
  for insert with check (auth.uid() = sender_id);

drop policy if exists "Users can update connection requests they received" on public.peer_connections;
create policy "Users can update connection requests they received" on public.peer_connections
  for update using (auth.uid() = receiver_id);

-- Peer Conversations Policies
drop policy if exists "Users can view conversations they participate in" on public.peer_conversations;
create policy "Users can view conversations they participate in" on public.peer_conversations
  for select using (auth.role() = 'authenticated');

drop policy if exists "Users can insert conversations" on public.peer_conversations;
create policy "Users can insert conversations" on public.peer_conversations
  for insert with check (true);

-- Peer Conversation Participants Policies
drop policy if exists "Users can view participants in their conversations" on public.peer_conversation_participants;
create policy "Users can view participants in their conversations" on public.peer_conversation_participants
  for select using (auth.role() = 'authenticated');

drop policy if exists "Allow inserting participants" on public.peer_conversation_participants;
create policy "Allow inserting participants" on public.peer_conversation_participants
  for insert with check (true);

-- Peer Messages Policies
drop policy if exists "Users can view messages in their conversations" on public.peer_messages;
create policy "Users can view messages in their conversations" on public.peer_messages
  for select using (
    exists (
      select 1 from public.peer_conversation_participants
      where peer_conversation_participants.conversation_id = conversation_id
      and peer_conversation_participants.user_id = auth.uid()
    )
  );

drop policy if exists "Users can insert messages into their conversations" on public.peer_messages;
create policy "Users can insert messages into their conversations" on public.peer_messages
  for insert with check (
    auth.uid() = sender_id and
    exists (
      select 1 from public.peer_conversation_participants
      where peer_conversation_participants.conversation_id = conversation_id
      and peer_conversation_participants.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update message read status" on public.peer_messages;
create policy "Users can update message read status" on public.peer_messages
  for update using (
    exists (
      select 1 from public.peer_conversation_participants
      where peer_conversation_participants.conversation_id = conversation_id
      and peer_conversation_participants.user_id = auth.uid()
    )
  );

-- ==========================================
-- ENABLE REALTIME REPLICATION FOR PEER CHATS
-- ==========================================
do $$
begin
  -- Add peer_connections if not already added
  if not exists (
    select 1 from pg_publication_rel pr
    join pg_class c on c.oid = pr.prrelid
    join pg_publication p on p.oid = pr.prpubid
    where p.pubname = 'supabase_realtime' and c.relname = 'peer_connections'
  ) then
    alter publication supabase_realtime add table public.peer_connections;
  end if;

  -- Add peer_conversations if not already added
  if not exists (
    select 1 from pg_publication_rel pr
    join pg_class c on c.oid = pr.prrelid
    join pg_publication p on p.oid = pr.prpubid
    where p.pubname = 'supabase_realtime' and c.relname = 'peer_conversations'
  ) then
    alter publication supabase_realtime add table public.peer_conversations;
  end if;

  -- Add peer_conversation_participants if not already added
  if not exists (
    select 1 from pg_publication_rel pr
    join pg_class c on c.oid = pr.prrelid
    join pg_publication p on p.oid = pr.prpubid
    where p.pubname = 'supabase_realtime' and c.relname = 'peer_conversation_participants'
  ) then
    alter publication supabase_realtime add table public.peer_conversation_participants;
  end if;

  -- Add peer_messages if not already added
  if not exists (
    select 1 from pg_publication_rel pr
    join pg_class c on c.oid = pr.prrelid
    join pg_publication p on p.oid = pr.prpubid
    where p.pubname = 'supabase_realtime' and c.relname = 'peer_messages'
  ) then
    alter publication supabase_realtime add table public.peer_messages;
  end if;
end;
$$;

-- ==========================================
-- FILE ATTACHMENT COLUMNS FOR PEER MESSAGES
-- ==========================================
alter table public.peer_messages add column if not exists attachment_url text;
alter table public.peer_messages add column if not exists attachment_name text;

-- ==========================================
-- STORAGE BUCKET FOR CHAT ATTACHMENTS
-- ==========================================
insert into storage.buckets (id, name, public)
values ('chat-attachments', 'chat-attachments', true)
on conflict (id) do update set public = true;

-- Setup Storage Policies for Chat Attachments
drop policy if exists "Allow public read access to chat attachments" on storage.objects;
create policy "Allow public read access to chat attachments"
  on storage.objects for select using (bucket_id = 'chat-attachments');

drop policy if exists "Allow authenticated users to upload chat attachments" on storage.objects;
create policy "Allow authenticated users to upload chat attachments"
  on storage.objects for insert with check (
    bucket_id = 'chat-attachments' and auth.role() = 'authenticated'
  );

-- 20. USER ENROLLMENTS Table
create table if not exists public.user_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  course_id integer references public.courses(id) on delete cascade not null,
  progress integer default 0,
  created_at timestamp with time zone default now(),
  unique(user_id, course_id)
);

alter table public.user_enrollments enable row level security;
drop policy if exists "Users can view their own enrollments" on public.user_enrollments;
create policy "Users can view their own enrollments" on public.user_enrollments for select using (auth.uid() = user_id);
drop policy if exists "Users can insert their own enrollments" on public.user_enrollments;
create policy "Users can insert their own enrollments" on public.user_enrollments for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own enrollments" on public.user_enrollments;
create policy "Users can update their own enrollments" on public.user_enrollments for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own enrollments" on public.user_enrollments;
create policy "Users can delete their own enrollments" on public.user_enrollments for delete using (auth.uid() = user_id);

-- Alter assessments table to add columns if they do not exist
alter table public.assessments add column if not exists start_date timestamp with time zone;
alter table public.assessments add column if not exists due_date timestamp with time zone;
alter table public.assessments add column if not exists last_penalized_at timestamp with time zone;

-- Policies for evaluations table updates and deletions
drop policy if exists "Users can update their own evaluations" on public.evaluations;
create policy "Users can update their own evaluations" on public.evaluations for update using (auth.uid() = user_id);

drop policy if exists "Users can delete their own evaluations" on public.evaluations;
create policy "Users can delete their own evaluations" on public.evaluations for delete using (auth.uid() = user_id);

-- ==========================================
-- 21. COURSE SECTIONS Table
-- ==========================================
create table if not exists public.course_sections (
  id serial primary key,
  course_title text not null,
  section_index integer not null,
  title text not null,
  start_sec integer not null,
  duration text not null,
  quiz jsonb not null
);

alter table public.course_sections enable row level security;
drop policy if exists "Anyone can view course sections" on public.course_sections;
create policy "Anyone can view course sections" on public.course_sections for select using (true);

-- ==========================================
-- 22. ACHIEVEMENTS Table
-- ==========================================
create table if not exists public.achievements (
  id text primary key,
  title text not null,
  emoji text not null,
  requirement text not null,
  metric text not null,
  threshold integer not null,
  color text not null
);

alter table public.achievements enable row level security;
drop policy if exists "Anyone can view achievements" on public.achievements;
create policy "Anyone can view achievements" on public.achievements for select using (true);

-- ==========================================
-- SEED DATA FOR COURSE SECTIONS, ACHIEVEMENTS, AND MATERIALS
-- ==========================================

-- Course Sections and Quizzes
insert into public.course_sections (course_title, section_index, title, start_sec, duration, quiz) values
('React Native & Expo Ecosystem', 1, 'Section 1: Introduction to React Native & Expo Starter', 0, '10 mins', '{"question": "What is the primary benefit of using Expo with React Native?", "options": ["It compiles to native platforms without Xcode/Android Studio manual installs", "It forces you to write code in pure HTML/CSS styles", "It completely removes JavaScript from the runtime engine", "It only supports web-based targets"], "correctAnswer": 0}'),
('React Native & Expo Ecosystem', 2, 'Section 2: Layouts, Styling, Flexbox & Component States', 600, '15 mins', '{"question": "Which React Native element is the equivalent of a <div> in normal HTML web pages?", "options": ["Text", "Div", "View", "Container"], "correctAnswer": 2}'),
('React Native & Expo Ecosystem', 3, 'Section 3: Navigation, App Router & Device API Integrations', 1500, '20 mins', '{"question": "Which navigation routing library is built-in in modern Expo SDK releases?", "options": ["react-router-dom", "Expo Router", "native-navigation", "window.location"], "correctAnswer": 1}'),

('HTML5, CSS3, & Modern Grid', 1, 'Section 1: Semantic Elements & Document Headers', 0, '12 mins', '{"question": "Which HTML5 semantic element is most appropriate for a syndicatable blog post?", "options": ["<section>", "<div>", "<article>", "<aside>"], "correctAnswer": 2}'),
('HTML5, CSS3, & Modern Grid', 2, 'Section 2: Flexible Box Layouts & Media Queries', 720, '15 mins', '{"question": "What is the default direction of flex-direction in CSS Flexbox?", "options": ["row", "column", "row-reverse", "grid"], "correctAnswer": 0}'),
('HTML5, CSS3, & Modern Grid', 3, 'Section 3: CSS Grid Gardens & Auto-fit Columns', 1620, '18 mins', '{"question": "Which CSS property defines column tracks and sizes in grid templates?", "options": ["grid-column-gap", "grid-template-columns", "grid-rows", "flex-basis"], "correctAnswer": 1}'),

('JavaScript Fundamentals & DOM', 1, 'Section 1: Variables, Types & Block Scopes', 0, '10 mins', '{"question": "Which variable declaration keyword is block-scoped and prevents value reassignments?", "options": ["var", "let", "const", "define"], "correctAnswer": 2}'),
('JavaScript Fundamentals & DOM', 2, 'Section 2: Functions, Array Map/Filter/Reduce & Callbacks', 600, '12 mins', '{"question": "Which array method returns a new array containing items that evaluate true inside a callback function?", "options": ["map()", "filter()", "forEach()", "reduce()"], "correctAnswer": 1}'),
('JavaScript Fundamentals & DOM', 3, 'Section 3: DOM Selectors & Document Event Listeners', 1320, '15 mins', '{"question": "Which DOM method returns the first element that matches the specified CSS selectors?", "options": ["getElementById", "getElementsByClassName", "querySelector", "querySelectorAll"], "correctAnswer": 2}'),

('Intro to React & Component States', 1, 'Section 1: JSX Syntax & Virtual DOM Diffing', 0, '10 mins', '{"question": "What is JSX in React component development?", "options": ["A JavaScript XML syntax extension", "A styling stylesheet framework", "A transpiler utility", "A direct browser compiler"], "correctAnswer": 0}'),
('Intro to React & Component States', 2, 'Section 2: Functional Components & Custom Props passing', 600, '12 mins', '{"question": "How are initial arguments passed down from parent to child React components?", "options": ["Via local storage", "Via component context hook", "Via Component Props object", "Via global window objects"], "correctAnswer": 2}'),
('Intro to React & Component States', 3, 'Section 3: useState Hooks & Rendering lifecycles', 1320, '15 mins', '{"question": "Which built-in Hook allows functional components to store and update local state values?", "options": ["useEffect", "useState", "useRef", "useContext"], "correctAnswer": 1}')
on conflict do nothing;

-- Achievements
insert into public.achievements (id, title, emoji, requirement, metric, threshold, color) values
('first_course', 'First Course Completed', '🏆', 'Complete 1 course from registered pathways', 'courses_completed', 1, '#f59e0b'),
('streak_30', '30-Day Streak', '🔥', 'Maintain a consecutive study streak of 30 days', 'streak', 30, '#ef4444'),
('quizzes_100', '100 Quizzes', '📚', 'Answer questions correctly to reach 1,000+ XP', 'xp', 1000, '#3b82f6'),
('coding_master', 'Coding Master', '💻', 'Earn 5,000+ total Experience Points (XP)', 'xp', 5000, '#10b981')
on conflict (id) do nothing;

-- Course Reference Materials
insert into public.resources (id, title, subject, level, type, rating, downloads, trending, author, focus_domain, course_title) values
('m_flexbox_garden', 'Interactive CSS Grid Garden Game', 'Web Basics', 'Beginner', 'Notes', 4.8, 2200, false, 'System Instructor', 'Frontend', 'HTML5, CSS3, & Modern Grid'),
('m_mdn_html_css', 'MDN Web Docs: HTML & CSS Basics', 'Web Basics', 'Beginner', 'PDF', 4.9, 5400, true, 'System Instructor', 'Frontend', 'HTML5, CSS3, & Modern Grid'),
('m_css_tricks_flexbox', 'CSS Tricks: Complete Guide to Flexbox', 'Web Basics', 'Beginner', 'PDF', 4.9, 8700, true, 'System Instructor', 'Frontend', 'HTML5, CSS3, & Modern Grid'),

('m_mdn_js', 'MDN Web Docs: JavaScript Programming Guide', 'JS Core', 'Beginner', 'PDF', 4.9, 3900, true, 'System Instructor', 'Frontend', 'JavaScript Fundamentals & DOM'),
('m_js_info', 'JavaScript.info - Comprehensive Tutorial', 'JS Core', 'Beginner', 'Notes', 4.8, 6200, false, 'System Instructor', 'Frontend', 'JavaScript Fundamentals & DOM'),
('m_eloquent_js', 'Eloquent JavaScript (Free Digital Book)', 'JS Core', 'Beginner', 'PDF', 4.9, 8900, true, 'System Instructor', 'Frontend', 'JavaScript Fundamentals & DOM'),

('m_react_quickstart', 'React Official Docs: Quick Start Guide', 'React Framework', 'Beginner', 'PDF', 4.9, 7300, true, 'System Instructor', 'Frontend', 'Intro to React & Component States'),
('m_react_tictactoe', 'React Tutorial: Tic-Tac-Toe Game', 'React Framework', 'Beginner', 'Notes', 4.7, 4900, false, 'System Instructor', 'Frontend', 'Intro to React & Component States'),
('m_thinking_react', 'Thinking in React: Design Paradigm', 'React Framework', 'Beginner', 'PDF', 4.8, 5100, false, 'System Instructor', 'Frontend', 'Intro to React & Component States'),

('m_rn_apis', 'React Native: Interactive Core APIs Docs', 'Cross-Platform', 'Beginner', 'PDF', 4.9, 4200, true, 'System Instructor', 'Mobile', 'React Native & Expo Ecosystem'),
('m_expo_docs', 'Expo Docs: Learn the App Workflow', 'Cross-Platform', 'Beginner', 'PDF', 4.9, 9100, true, 'System Instructor', 'Mobile', 'React Native & Expo Ecosystem'),
('m_rn_express', 'React Native Express: Quick Reference Guide', 'Cross-Platform', 'Beginner', 'Notes', 4.8, 5700, false, 'System Instructor', 'Mobile', 'React Native & Expo Ecosystem'),

('m_python_tuts', 'Python 3 Official Tutorial', 'Python Dev', 'Beginner', 'PDF', 4.9, 6400, true, 'System Instructor', 'AI', 'Python Fundamentals & Packages'),
('m_real_python', 'Real Python: Interactive Learning Paths', 'Python Dev', 'Beginner', 'PDF', 4.9, 8200, true, 'System Instructor', 'AI', 'Python Fundamentals & Packages'),
('m_w3s_python', 'W3Schools Python Syntax Reference', 'Python Dev', 'Beginner', 'Notes', 4.8, 3100, false, 'System Instructor', 'AI', 'Python Fundamentals & Packages')
on conflict (id) do nothing;


