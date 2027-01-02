-- Phase 4: matching questions to the topics of a syllabus.

-- Each question remembers the syllabus it was compared with. A new version of the
-- syllabus therefore makes every question wait for a new comparison.
alter table public.extracted_questions
  add column matched_syllabus_id uuid
    references public.syllabi (id) on delete set null,
  -- The student says that no topic fits. Confirmed topics are in question_topics.
  add column outside_syllabus boolean not null default false;
create index on public.extracted_questions (matched_syllabus_id);

-- One matching job at a time for each subject, like the one for documents.
alter table public.subjects
  add column matching_started_at timestamptz,
  add column matching_token uuid,
  add column matching_error text;

create function public.claim_matching(p_subject uuid, p_owner uuid)
returns uuid
language sql
set search_path = ''
as $$
  update public.subjects set
    matching_started_at = now(),
    matching_token = gen_random_uuid(),
    matching_error = null
  where id = p_subject and owner_id = p_owner
    and (matching_started_at is null
      or matching_started_at < now() - interval '330 seconds')
  returning matching_token;
$$;
revoke all on function public.claim_matching from public, anon, authenticated;
grant execute on function public.claim_matching to service_role;

-- The syllabus that counts: the highest version of the subject.
create function private.current_syllabus(p_subject uuid)
returns uuid language sql stable set search_path = ''
as $$
  select id from public.syllabi where subject_id = p_subject
  order by version desc limit 1;
$$;
revoke all on function private.current_syllabus from public;
grant execute on function private.current_syllabus to authenticated, service_role;

-- Saves one batch: [{question, topic or null, confidence, confirmed}]. Skips
-- questions that were answered in the meantime, so that a slow job can never undo a
-- correction. Returns how many were saved.
create function public.save_matches(p_owner uuid, p_syllabus uuid, p_matches jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
  saved integer := 0;
begin
  for item in select * from jsonb_array_elements(p_matches) loop
    update public.extracted_questions q
    set matched_syllabus_id = p_syllabus, outside_syllabus = false
    from public.papers p
    where q.id = (item ->> 'question')::uuid and q.owner_id = p_owner
      and q.matched_syllabus_id is distinct from p_syllabus
      and p.id = q.paper_id
      and private.current_syllabus(p.subject_id) = p_syllabus;
    continue when not found;
    saved := saved + 1;
    delete from public.question_topics
    where question_id = (item ->> 'question')::uuid;
    insert into public.question_topics
      (question_id, topic_id, owner_id, confidence, confirmed)
    select (item ->> 'question')::uuid, t.id, p_owner,
      (item ->> 'confidence')::real, (item ->> 'confirmed')::boolean
    from public.topics t
    join public.chapters c on c.id = t.chapter_id
    where t.id = (item ->> 'topic')::uuid and c.syllabus_id = p_syllabus;
  end loop;
  return saved;
end;
$$;
revoke all on function public.save_matches from public, anon, authenticated;
grant execute on function public.save_matches to service_role;

-- A student's own decision. It runs as the student, so row level security applies.
-- No topic means: this question is outside the syllabus.
create function public.set_question_topic(p_question uuid, p_topic uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  syllabus uuid;
begin
  select private.current_syllabus(p.subject_id) into syllabus
  from public.extracted_questions q
  join public.papers p on p.id = q.paper_id
  where q.id = p_question and q.owner_id = me
  for update of q;
  if syllabus is null then
    raise exception 'No such question, or no syllabus'
      using errcode = 'no_data_found';
  end if;
  if p_topic is not null and not exists (
    select 1 from public.topics t
    join public.chapters c on c.id = t.chapter_id
    where t.id = p_topic and c.syllabus_id = syllabus
  ) then
    raise exception 'The topic is not in this syllabus'
      using errcode = 'no_data_found';
  end if;

  update public.extracted_questions
  set matched_syllabus_id = syllabus, outside_syllabus = p_topic is null
  where id = p_question;
  delete from public.question_topics where question_id = p_question;
  if p_topic is not null then
    insert into public.question_topics
      (question_id, topic_id, owner_id, confidence, confirmed)
    values (p_question, p_topic, me, 1, true);
  end if;
end;
$$;
revoke all on function public.set_question_topic from public, anon;
grant execute on function public.set_question_topic to authenticated;
