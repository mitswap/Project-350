-- Phase 3: upload and extraction. Only additions, so the live app keeps working.

-- When the student read that Google may use and review what they upload.
alter table public.profiles add column ai_notice_at timestamptz;
grant update (ai_notice_at) on public.profiles to authenticated;

alter table public.documents
  -- What the pipeline has finished so far. A retry continues from here.
  add column extracted_text text check (char_length(extracted_text) <= 200000),
  -- The unreviewed result. Emptied when the student saves it.
  add column draft jsonb check (octet_length(draft::text) <= 2000000),
  -- Who is working on it, and since when. See claim_document().
  add column processing_token uuid,
  add column processing_started_at timestamptz;

-- Pipeline ------------------------------------------------------------------

-- Gives one worker the right to process a document. A worker may run for at
-- most 300 seconds (the Vercel limit), so after 330 it must have stopped, and
-- another may continue. The token stops a late worker from overwriting it.
create function public.claim_document(
  p_document uuid, p_owner uuid, p_retry boolean default false
)
returns setof public.documents
language sql
set search_path = ''
as $$
  update public.documents set
    processing_token = gen_random_uuid(),
    processing_started_at = now(),
    error_code = null,
    status = case when extracted_text is null and source_text is null
      then 'extracting' else 'structuring' end::public.document_status
  where id = p_document and owner_id = p_owner and (
    (p_retry and status = 'failed')
    or (
      status in ('uploaded', 'extracting', 'structuring')
      and (processing_started_at is null
        or processing_started_at < now() - interval '330 seconds')
    )
  )
  returning *;
$$;
revoke all on function public.claim_document from public, anon, authenticated;
grant execute on function public.claim_document to service_role;

-- AI quota ------------------------------------------------------------------

-- Google's daily limits reset at midnight Pacific time, so ours do too.
create function private.ai_day_start()
returns timestamptz language sql stable set search_path = ''
as $$
  select date_trunc('day', now() at time zone 'America/Los_Angeles')
    at time zone 'America/Los_Angeles';
$$;
revoke all on function private.ai_day_start() from public;
grant execute on function private.ai_day_start() to authenticated, service_role;

create index on public.ai_usage (model, created_at);

-- Counts and reserves one AI request in one step, so parallel requests cannot
-- pass a limit together. The row starts as an error, and becomes a success when
-- the answer arrives. A crash therefore still counts.
create function public.claim_ai_call(
  p_user uuid,
  p_feature text,
  p_model text,
  p_user_limit integer,
  p_model_limit integer,
  out call_id uuid,
  out refusal text
)
language plpgsql
set search_path = ''
as $$
declare
  day_start timestamptz := private.ai_day_start();
begin
  perform pg_advisory_xact_lock(hashtext('claim_ai_call'));
  if (
    select count(*) from public.ai_usage
    where user_id = p_user and feature = p_feature
      and status <> 'cached' and created_at >= day_start
  ) >= p_user_limit then
    refusal := 'user_quota';
    return;
  end if;
  -- "quota_exceeded" means the provider itself said: no more today.
  if exists (
    select 1 from public.ai_usage
    where model = p_model and status = 'quota_exceeded' and created_at >= day_start
  ) or (
    select count(*) from public.ai_usage
    where model = p_model and status <> 'cached' and created_at >= day_start
  ) >= p_model_limit then
    refusal := 'model_quota';
    return;
  end if;
  insert into public.ai_usage (user_id, feature, model, status)
  values (p_user, p_feature, p_model, 'error')
  returning id into call_id;
end;
$$;
revoke all on function public.claim_ai_call from public, anon, authenticated;
grant execute on function public.claim_ai_call to service_role;

-- For "readings left today". Row level security limits it to the user's rows.
create function public.ai_calls_today(p_feature text)
returns integer language sql stable set search_path = ''
as $$
  select count(*)::integer from public.ai_usage
  where user_id = (select auth.uid()) and feature = p_feature
    and status <> 'cached' and created_at >= private.ai_day_start();
$$;
revoke all on function public.ai_calls_today from public, anon;
grant execute on function public.ai_calls_today to authenticated;

-- Saving a reviewed draft ---------------------------------------------------

-- Both run as the user, so row level security applies. Everything is saved, or
-- nothing. Saving twice changes nothing, because the second call finds "ready".

create function private.lock_reviewed_document(
  p_document uuid, p_kind public.document_kind
)
returns public.documents
language plpgsql
set search_path = ''
as $$
declare
  doc public.documents;
begin
  select * into doc from public.documents
  where id = p_document and owner_id = (select auth.uid()) and kind = p_kind
  for update;
  if not found then
    raise exception 'No such document' using errcode = 'no_data_found';
  end if;
  if doc.status not in ('review', 'ready') then
    raise exception 'The document is not ready for review'
      using errcode = 'object_not_in_prerequisite_state';
  end if;
  return doc;
end;
$$;
revoke all on function private.lock_reviewed_document from public;
grant execute on function private.lock_reviewed_document to authenticated;

create function public.save_paper(p_document uuid, p_draft jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  doc public.documents := private.lock_reviewed_document(p_document, 'paper');
  new_paper uuid;
begin
  if doc.status = 'ready' then return; end if;
  insert into public.papers (owner_id, subject_id, document_id, exam_name, year)
  values (doc.owner_id, doc.subject_id, doc.id,
    p_draft ->> 'examName', (p_draft ->> 'year')::smallint)
  returning id into new_paper;

  insert into public.extracted_questions
    (owner_id, paper_id, position, number, body, type, marks)
  select doc.owner_id, new_paper, n - 1, q ->> 'number', q ->> 'body',
    (q ->> 'type')::public.question_type, (q ->> 'marks')::numeric
  from jsonb_array_elements(p_draft -> 'questions') with ordinality as t (q, n);
  if not found then
    raise exception 'A paper needs a question' using errcode = 'check_violation';
  end if;

  update public.documents set status = 'ready', draft = null where id = doc.id;
end;
$$;
revoke all on function public.save_paper from public, anon;
grant execute on function public.save_paper to authenticated;

-- Returns the subject, which is created here if the syllabus came first.
create function public.save_syllabus(p_document uuid, p_draft jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  doc public.documents := private.lock_reviewed_document(p_document, 'syllabus');
  subject uuid := doc.subject_id;
  new_syllabus uuid;
  new_chapter uuid;
  chapter jsonb;
  n bigint;
begin
  if doc.status = 'ready' then return subject; end if;
  if jsonb_array_length(p_draft -> 'chapters') = 0 then
    raise exception 'A syllabus needs a chapter' using errcode = 'check_violation';
  end if;

  if subject is null then
    insert into public.subjects (owner_id, name)
    values (doc.owner_id, p_draft ->> 'subjectName')
    returning id into subject;
  else
    -- Also a lock, so that two syllabi cannot get the same version.
    update public.subjects set name = p_draft ->> 'subjectName' where id = subject;
  end if;

  insert into public.syllabi
    (owner_id, subject_id, document_id, version, status, published_at)
  values (doc.owner_id, subject, doc.id,
    (select coalesce(max(version), 0) + 1 from public.syllabi
      where subject_id = subject),
    'published', now())
  returning id into new_syllabus;

  for chapter, n in
    select * from jsonb_array_elements(p_draft -> 'chapters') with ordinality
  loop
    insert into public.chapters (owner_id, syllabus_id, position, title)
    values (doc.owner_id, new_syllabus, n - 1, chapter ->> 'title')
    returning id into new_chapter;
    insert into public.topics (owner_id, chapter_id, position, title)
    select doc.owner_id, new_chapter, i - 1, title
    from jsonb_array_elements_text(chapter -> 'topics')
      with ordinality as t (title, i);
  end loop;

  update public.documents
  set status = 'ready', draft = null, subject_id = subject where id = doc.id;
  return subject;
end;
$$;
revoke all on function public.save_syllabus from public, anon;
grant execute on function public.save_syllabus to authenticated;
