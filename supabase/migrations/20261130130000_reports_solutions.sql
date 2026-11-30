-- Question reports (students flag problems) + solutions (scaffolding, not shown until published)

create type public.report_reason as enum ('text_error','wrong_tags','missing_part','formatting','duplicate','solution_incorrect','other');
create type public.report_status as enum ('open','resolved','dismissed');

create table public.question_reports (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions on delete cascade,
  reporter_id uuid references public.profiles on delete set null,
  reason public.report_reason not null,
  details text check (char_length(details) <= 1000),
  question_snapshot text,
  status public.report_status not null default 'open',
  resolution_note text,
  resolved_by uuid references public.profiles on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index question_reports_question_idx on public.question_reports (question_id, status);
create index question_reports_status_idx on public.question_reports (status, created_at desc);
create unique index question_reports_one_open_per_user
  on public.question_reports (question_id, reporter_id) where status = 'open' and reporter_id is not null;

-- Server-controlled fields: snapshot the question text, force open status, throttle.
create or replace function public.prepare_question_report()
returns trigger language plpgsql security definer set search_path = public as $$
declare recent int;
begin
  select body into new.question_snapshot from public.questions where id = new.question_id;
  if not found then raise exception 'Question not found'; end if;
  if not public.is_staff() then
    new.status := 'open'; new.resolution_note := null; new.resolved_by := null; new.resolved_at := null;
    new.reporter_id := auth.uid();
  end if;
  select count(*) into recent from public.question_reports
    where question_id = new.question_id and created_at > now() - interval '1 hour';
  if recent >= 25 then raise exception 'Too many reports for this question right now'; end if;
  return new;
end;
$$;
create trigger question_reports_prepare before insert on public.question_reports
  for each row execute function public.prepare_question_report();

alter table public.question_reports enable row level security;
create policy "reports insert by anyone" on public.question_reports
  for insert with check (true);
create policy "reports read own or staff" on public.question_reports
  for select using (public.is_staff() or reporter_id = auth.uid());
create policy "reports staff update" on public.question_reports
  for update using (public.is_staff()) with check (public.is_staff());
create policy "reports staff delete" on public.question_reports
  for delete using (public.is_staff());

grant insert on public.question_reports to anon, authenticated;
grant select, update, delete on public.question_reports to authenticated;

-- Solutions: room for later. Only published solutions are visible to students.
create type public.solution_status as enum ('draft','published');

create table public.solutions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references public.questions on delete cascade,
  body text not null,
  status public.solution_status not null default 'draft',
  author_id uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger solutions_touch before update on public.solutions
  for each row execute function public.touch_updated_at();

alter table public.solutions enable row level security;
create policy "solutions public read" on public.solutions
  for select using (status = 'published' or public.is_staff());
create policy "solutions staff write" on public.solutions
  for all using (public.is_staff()) with check (public.is_staff());

grant select on public.solutions to anon, authenticated;
grant insert, update, delete on public.solutions to authenticated;
