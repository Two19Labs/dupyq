-- Import pipeline + Paper repository support.

-- Why a question is waiting in Review, and whether it's outside today's syllabus (old CBCS papers).
alter table public.questions add column if not exists review_note text;
alter table public.questions add column if not exists off_syllabus boolean not null default false;

-- Public bucket for past-paper PDFs. Anyone can download; only staff can upload/replace/delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('papers', 'papers', true, 52428800, array['application/pdf'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "papers public read" on storage.objects;
create policy "papers public read" on storage.objects for select using (bucket_id = 'papers');
drop policy if exists "papers staff insert" on storage.objects;
create policy "papers staff insert" on storage.objects for insert to authenticated with check (bucket_id = 'papers' and public.is_staff());
drop policy if exists "papers staff update" on storage.objects;
create policy "papers staff update" on storage.objects for update to authenticated using (bucket_id = 'papers' and public.is_staff());
drop policy if exists "papers staff delete" on storage.objects;
create policy "papers staff delete" on storage.objects for delete to authenticated using (bucket_id = 'papers' and public.is_staff());
