-- Admin access by email allowlist (same idea as OneStop / SSCBS OS).
-- Only emails listed here, signed in with a verified email, are staff.
-- To add someone:    insert into public.staff_emails (email, role) values ('name@example.com', 'editor');
-- To remove someone: delete from public.staff_emails where email = 'name@example.com';

create table if not exists public.staff_emails (
  email text primary key check (email = lower(email)),
  role public.user_role not null default 'editor' check (role in ('editor', 'admin')),
  added_at timestamptz not null default now()
);

alter table public.staff_emails enable row level security;
-- No policies on purpose: the browser can't read or change this list. Manage it in the SQL editor.
revoke all on public.staff_emails from anon, authenticated;

-- Staff = signed-in user whose verified email is on the list.
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from auth.users u join public.staff_emails s on s.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

-- Keep profiles.role in step with the list (the app reads role for the UI).
create or replace function public.sync_staff_roles()
returns void language sql security definer set search_path = public, auth as $$
  update public.profiles p
     set role = coalesce(s.role, 'student')
    from auth.users u left join public.staff_emails s on s.email = lower(u.email)
   where u.id = p.id and p.role is distinct from coalesce(s.role, 'student');
$$;

create or replace function public.staff_emails_changed()
returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.sync_staff_roles(); return null; end;
$$;

drop trigger if exists staff_emails_sync on public.staff_emails;
create trigger staff_emails_sync after insert or update or delete on public.staff_emails
  for each statement execute function public.staff_emails_changed();

-- New sign-ups on the list get their role straight away.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce((select role from public.staff_emails where email = lower(new.email)), 'student')
  );
  return new;
end;
$$;

insert into public.staff_emails (email, role) values ('adityasinghani1610@gmail.com', 'admin')
  on conflict (email) do update set role = excluded.role;
