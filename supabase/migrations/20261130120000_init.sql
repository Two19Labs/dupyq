-- Paperwise: initial schema
-- Structure: college -> programme -> course -> unit -> topic; exam_paper -> question.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('student', 'editor', 'admin');

create table public.colleges (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  short_name text,
  is_live boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.programmes (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,                    -- Bachelor of Management Studies
  short_name text,                       -- BMS
  scheme text not null default 'UGCF-2022',
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  role public.user_role not null default 'student',
  college_id uuid references public.colleges on delete set null,
  programme_id uuid references public.programmes on delete set null,
  semester int check (semester between 1 and 8),
  created_at timestamptz not null default now()
);

create table public.college_programmes (
  college_id uuid not null references public.colleges on delete cascade,
  programme_id uuid not null references public.programmes on delete cascade,
  primary key (college_id, programme_id)
);

-- ---------------------------------------------------------------------------
-- Syllabus
-- ---------------------------------------------------------------------------
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  code text,                             -- unique paper code, e.g. 2922061101
  name text not null,
  category text check (category in ('DSC','DSE','GE','SEC','AEC','VAC')),
  semester int check (semester between 1 and 8),
  scheme text not null default 'UGCF-2022',
  syllabus_url text,
  created_at timestamptz not null default now()
);

create table public.programme_courses (
  programme_id uuid not null references public.programmes on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  semester int check (semester between 1 and 8),
  primary key (programme_id, course_id)
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  number int not null,
  title text not null,
  description text,
  unique (course_id, number)
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units on delete cascade,
  name text not null
);

-- ---------------------------------------------------------------------------
-- Papers and questions
-- ---------------------------------------------------------------------------
create table public.exam_papers (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  year int not null,
  session text not null default 'Nov-Dec' check (session in ('May-June','Nov-Dec','Other')),
  exam_type text not null default 'regular' check (exam_type in ('regular','supplementary','other')),
  label text,                            -- free label when session is unclear, e.g. "2023-25"
  paper_code text,                       -- code printed on the paper (may differ for old schemes)
  scheme text not null default 'UGCF-2022',
  serial_no text,                        -- "Sr. No. of Question Paper"
  max_marks int,
  duration_minutes int,
  instructions text,
  source_url text,
  pdf_path text,
  notes text,
  created_at timestamptz not null default now()
);

create type public.question_status as enum ('draft', 'review', 'published', 'archived');

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  exam_paper_id uuid references public.exam_papers on delete set null,
  course_id uuid not null references public.courses on delete cascade,
  unit_id uuid references public.units on delete set null,
  question_number text,                  -- "4(b)"
  sort_order int not null default 0,
  body text not null,                    -- markdown + LaTeX
  marks numeric,
  question_type text check (question_type in ('long','short_note','case','numerical','mcq','other')),
  choice_note text,                      -- "Attempt any three" / "OR"
  status public.question_status not null default 'draft',
  ai_confidence numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.question_topics (
  question_id uuid not null references public.questions on delete cascade,
  topic_id uuid not null references public.topics on delete cascade,
  primary key (question_id, topic_id)
);

create index questions_course_unit_status_idx on public.questions (course_id, unit_id, status);
create index questions_paper_idx on public.questions (exam_paper_id, sort_order);
create index exam_papers_course_idx on public.exam_papers (course_id, year desc);

-- ---------------------------------------------------------------------------
-- Student tracking (login required)
-- ---------------------------------------------------------------------------
create type public.question_mark as enum ('bookmark', 'doubt', 'practiced');

create table public.user_question_marks (
  user_id uuid not null references public.profiles on delete cascade,
  question_id uuid not null references public.questions on delete cascade,
  mark public.question_mark not null,
  created_at timestamptz not null default now(),
  primary key (user_id, question_id, mark)
);

create table public.saved_filters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  name text not null,
  query text not null,                   -- URL search string, e.g. "unit=1,3&type=case"
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers and triggers
-- ---------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('editor','admin'));
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger questions_touch before update on public.questions
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.colleges            enable row level security;
alter table public.programmes          enable row level security;
alter table public.profiles            enable row level security;
alter table public.college_programmes  enable row level security;
alter table public.courses             enable row level security;
alter table public.programme_courses   enable row level security;
alter table public.units               enable row level security;
alter table public.topics              enable row level security;
alter table public.exam_papers         enable row level security;
alter table public.questions           enable row level security;
alter table public.question_topics     enable row level security;
alter table public.user_question_marks enable row level security;
alter table public.saved_filters       enable row level security;

-- Reference data: anyone reads, staff writes.
do $$
declare t text;
begin
  foreach t in array array['colleges','programmes','college_programmes','courses','programme_courses',
                           'units','topics','exam_papers','question_topics']
  loop
    execute format('create policy "%1$s public read" on public.%1$I for select using (true)', t);
    execute format('create policy "%1$s staff write" on public.%1$I for all using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

-- Questions: public sees published only; staff sees and writes everything.
create policy "questions public read" on public.questions
  for select using (status = 'published' or public.is_staff());
create policy "questions staff write" on public.questions
  for all using (public.is_staff()) with check (public.is_staff());

-- Profiles: read and edit your own (role column is not updatable by users).
create policy "profiles read own" on public.profiles
  for select using (id = auth.uid() or public.is_staff());
create policy "profiles update own" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (full_name, college_id, programme_id, semester) on public.profiles to authenticated;

-- Tracking: users own their rows.
create policy "marks own" on public.user_question_marks
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "filters own" on public.saved_filters
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
