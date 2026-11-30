-- Newer Supabase projects do not auto-grant table privileges to the API roles.
-- RLS policies (in the init migration) still decide which rows each role can touch.

grant usage on schema public to anon, authenticated;

grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;

-- Profiles: created by trigger only; users may edit a few columns of their own row.
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, college_id, programme_id, semester) on public.profiles to authenticated;

grant execute on function public.is_staff() to anon, authenticated;

alter default privileges in schema public grant select on tables to anon, authenticated;
alter default privileges in schema public grant insert, update, delete on tables to authenticated;
