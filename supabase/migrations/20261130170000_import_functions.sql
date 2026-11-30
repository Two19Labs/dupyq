-- Bulk-import helpers for the SQL editor (same rules as the CMS Import page).
-- Input is the same JSON as content/subjects/*.json and content/papers/**/*.json.
-- Not callable from the website: execute is revoked from anon/authenticated.

create or replace function public.import_subject(f jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_scheme text := coalesce(f->>'scheme', 'UGCF-2022');
  v_slug text := coalesce(f->>'slug', (f->'programmes'->0->>'slug') || '-' || regexp_replace(lower(f->>'name'), '[^a-z0-9]+', '-', 'g'));
  v_course uuid; v_unit uuid; p jsonb; u jsonb; t text; n_units int := 0;
begin
  select id into v_course from courses where slug = v_slug or (code = f->>'code' and scheme = v_scheme) limit 1;
  if v_course is null then
    insert into courses (slug, code, name, category, semester, scheme, syllabus_url)
    values (v_slug, f->>'code', f->>'name', f->>'category', (f->>'semester')::int, v_scheme, f->>'syllabus_url') returning id into v_course;
  else
    update courses set slug = v_slug, code = f->>'code', name = f->>'name', category = f->>'category',
      semester = (f->>'semester')::int, scheme = v_scheme, syllabus_url = f->>'syllabus_url' where id = v_course;
  end if;

  for p in select * from jsonb_array_elements(f->'programmes') loop
    insert into programme_courses (programme_id, course_id, semester)
    select id, v_course, coalesce((p->>'semester')::int, (f->>'semester')::int) from programmes where slug = p->>'slug'
    on conflict (programme_id, course_id) do update set semester = excluded.semester;
    if not found then raise exception 'Unknown degree slug %', p->>'slug'; end if;
  end loop;

  for u in select * from jsonb_array_elements(coalesce(f->'units', '[]')) loop
    insert into units (course_id, number, title, description)
    values (v_course, (u->>'number')::int, u->>'title', u->>'description')
    on conflict (course_id, number) do update set title = excluded.title, description = excluded.description
    returning id into v_unit;
    n_units := n_units + 1;
    for t in select jsonb_array_elements_text(coalesce(u->'topics', '[]')) loop
      insert into topics (unit_id, name) select v_unit, trim(t)
      where not exists (select 1 from topics where unit_id = v_unit and lower(name) = lower(trim(t)));
    end loop;
  end loop;
  return format('subject %s (%s): %s units', f->>'name', v_slug, n_units);
end $$;

create or replace function public.import_paper(f jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_course uuid; v_paper uuid; v_unit uuid; v_q uuid; q jsonb; t text; i int := 0;
  v_scheme text := coalesce(f->>'scheme', 'UGCF-2022');
  v_type text := coalesce(f->>'exam_type', 'regular');
  v_status question_status; v_note text; n_pub int := 0; n_rev int := 0;
begin
  select id into v_course from courses where code = f->>'subject' or slug = f->>'subject' order by (scheme = 'UGCF-2022') desc limit 1;
  if v_course is null then raise exception 'No subject %', f->>'subject'; end if;

  select id into v_paper from exam_papers
   where course_id = v_course and year = (f->>'year')::int and session = f->>'session' and exam_type = v_type and scheme = v_scheme
     and coalesce(label, '') = coalesce(f->>'label', '') and coalesce(paper_code, '') = coalesce(f->>'paper_code', '')
     and coalesce(serial_no, '') = coalesce(f->>'serial_no', '')
   limit 1;
  if v_paper is null then
    insert into exam_papers (course_id, year, session, exam_type, label, paper_code, scheme, serial_no, max_marks, duration_minutes, instructions, source_url, pdf_path)
    values (v_course, (f->>'year')::int, f->>'session', v_type, f->>'label', f->>'paper_code', v_scheme, f->>'serial_no',
      (f->>'max_marks')::int, (f->>'duration_minutes')::int, f->>'instructions', f->>'source_url', f->>'pdf_path')
    returning id into v_paper;
  else
    update exam_papers set max_marks = (f->>'max_marks')::int, duration_minutes = (f->>'duration_minutes')::int,
      instructions = f->>'instructions', source_url = f->>'source_url', pdf_path = coalesce(f->>'pdf_path', pdf_path) where id = v_paper;
  end if;

  for q in select * from jsonb_array_elements(f->'questions') loop
    i := i + 1;
    v_unit := null;
    if q->>'unit' is not null then select id into v_unit from units where course_id = v_course and number = (q->>'unit')::int; end if;
    v_note := q->>'review_note';
    if v_note is null and q->>'unit' is not null and v_unit is null then v_note := format('Unit %s does not exist for this subject', q->>'unit'); end if;
    if v_note is null and coalesce((q->>'confidence')::numeric, 1) < 0.8 then v_note := 'Low confidence; please check'; end if;
    if v_note is null and q->>'marks' is null then v_note := 'Marks missing'; end if;
    if v_note is null and v_unit is null and not coalesce((q->>'off_syllabus')::boolean, false) then v_note := 'No unit tagged'; end if;
    v_status := case when v_note is null then 'published' else 'review' end;
    if v_status = 'published' then n_pub := n_pub + 1; else n_rev := n_rev + 1; end if;

    select id into v_q from questions where exam_paper_id = v_paper and question_number = q->>'number' limit 1;
    if v_q is null then
      insert into questions (exam_paper_id, course_id, unit_id, question_number, sort_order, body, marks, question_type, choice_note, status, ai_confidence, review_note, off_syllabus)
      values (v_paper, v_course, v_unit, q->>'number', i * 10, trim(q->>'body'), (q->>'marks')::numeric, q->>'type', q->>'choice_note',
        v_status, (q->>'confidence')::numeric, v_note, coalesce((q->>'off_syllabus')::boolean, false))
      returning id into v_q;
    else
      update questions set unit_id = v_unit, sort_order = i * 10, body = trim(q->>'body'), marks = (q->>'marks')::numeric,
        question_type = q->>'type', choice_note = q->>'choice_note', status = v_status, ai_confidence = (q->>'confidence')::numeric,
        review_note = v_note, off_syllabus = coalesce((q->>'off_syllabus')::boolean, false) where id = v_q;
    end if;

    delete from question_topics where question_id = v_q;
    if v_unit is not null then
      for t in select jsonb_array_elements_text(coalesce(q->'topics', '[]')) loop
        insert into question_topics (question_id, topic_id)
        select v_q, id from topics where unit_id = v_unit and lower(name) = lower(t) on conflict do nothing;
      end loop;
    end if;
  end loop;
  return format('paper %s %s %s: %s published, %s review', f->>'subject', f->>'session', f->>'year', n_pub, n_rev);
end $$;

revoke all on function public.import_subject(jsonb) from public, anon, authenticated;
revoke all on function public.import_paper(jsonb) from public, anon, authenticated;
