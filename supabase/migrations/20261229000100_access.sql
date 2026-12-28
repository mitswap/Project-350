-- Who may read and change what. Every table has row level security, and the
-- API roles get only the grants listed here. Logged-out visitors get none.

-- Policy helpers. They run as their owner, so that a policy can look at another
-- table without starting that table's own policies in a circle.

create function private.is_teacher()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'teacher'
  );
$$;

create function private.has_profile()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()));
$$;

create function private.is_member(classroom uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.classroom_members
    where classroom_id = classroom and student_id = (select auth.uid())
  );
$$;

create function private.teaches(classroom uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.classrooms
    where id = classroom and teacher_id = (select auth.uid())
  );
$$;

create function private.can_read_syllabus(syllabus uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.syllabi s
    where s.id = syllabus and (
      s.owner_id = (select auth.uid())
      or (s.status = 'published' and private.is_member(s.classroom_id))
    )
  );
$$;

create function private.can_read_topic(topic uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.topics t
    join public.chapters c on c.id = t.chapter_id
    where t.id = topic and private.can_read_syllabus(c.syllabus_id)
  );
$$;

create function private.can_read_document(document uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.documents d
    where d.id = document and (
      d.owner_id = (select auth.uid())
      or (d.status = 'ready' and private.is_member(d.classroom_id))
    )
  );
$$;

create function private.has_attempt(exam uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.exam_attempts
    where exam_id = exam and student_id = (select auth.uid())
  );
$$;

create function private.has_submitted(question uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.exam_questions q
    join public.exam_attempts a on a.exam_id = q.exam_id
    where q.id = question
      and a.student_id = (select auth.uid())
      and a.submitted_at is not null
  );
$$;

create function private.owns_exam(exam uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.exams
    where id = exam and owner_id = (select auth.uid())
  );
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

-- Start from nothing, whatever the project's defaults were.
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Users: the role and the 18+ confirmation have no update grant at all.
grant select on public.profiles to authenticated;
grant update (name, language, timezone) on public.profiles to authenticated;
create policy "read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Tables where the owner does everything and nobody else sees anything.
do $$
declare
  t text;
begin
  foreach t in array array[
    'subjects', 'papers', 'extracted_questions', 'chat_threads',
    'chat_messages', 'routines', 'routine_tasks', 'task_completions',
    'flashcards', 'flashcard_reviews'
  ] loop
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "owner does everything" on public.%I
         for all to authenticated
         using (owner_id = (select auth.uid()))
         with check (owner_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- The same, but only for topics the owner is allowed to see.
do $$
declare
  t text;
begin
  foreach t in array array['question_topics', 'topic_stats'] loop
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "owner does everything" on public.%I
         for all to authenticated
         using (owner_id = (select auth.uid()))
         with check (owner_id = (select auth.uid())
           and private.can_read_topic(topic_id))', t);
  end loop;
end;
$$;

-- Classes. Joining happens through a function (Phase 7), never by insert.
grant select, insert, update, delete on public.classrooms to authenticated;
create policy "teacher or member reads" on public.classrooms
  for select to authenticated
  using (teacher_id = (select auth.uid()) or private.is_member(id));
create policy "teacher creates" on public.classrooms
  for insert to authenticated
  with check (teacher_id = (select auth.uid()) and private.is_teacher());
create policy "teacher updates" on public.classrooms
  for update to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));
create policy "teacher deletes" on public.classrooms
  for delete to authenticated using (teacher_id = (select auth.uid()));

grant select, delete on public.classroom_members to authenticated;
create policy "self or teacher reads" on public.classroom_members
  for select to authenticated
  using (student_id = (select auth.uid()) or private.teaches(classroom_id));
create policy "student leaves or teacher removes" on public.classroom_members
  for delete to authenticated
  using (student_id = (select auth.uid()) or private.teaches(classroom_id));

-- Owned rows that a class can read once they are shared.
do $$
declare
  t text;
begin
  foreach t in array array[
    'documents', 'document_chunks', 'syllabi', 'chapters', 'topics'
  ] loop
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "owner inserts" on public.%I for insert to authenticated
         with check (owner_id = (select auth.uid()))', t);
    execute format(
      'create policy "owner updates" on public.%I for update to authenticated
         using (owner_id = (select auth.uid()))
         with check (owner_id = (select auth.uid()))', t);
    execute format(
      'create policy "owner deletes" on public.%I for delete to authenticated
         using (owner_id = (select auth.uid()))', t);
  end loop;
end;
$$;

create policy "owner or class reads" on public.documents
  for select to authenticated using (
    owner_id = (select auth.uid())
    or (status = 'ready' and private.is_member(classroom_id))
  );
create policy "owner or class reads" on public.document_chunks
  for select to authenticated using (
    owner_id = (select auth.uid()) or private.can_read_document(document_id)
  );
create policy "owner or class reads" on public.syllabi
  for select to authenticated using (
    owner_id = (select auth.uid())
    or (status = 'published' and private.is_member(classroom_id))
  );
create policy "owner or class reads" on public.chapters
  for select to authenticated using (
    owner_id = (select auth.uid()) or private.can_read_syllabus(syllabus_id)
  );
create policy "owner or class reads" on public.topics
  for select to authenticated using (
    owner_id = (select auth.uid()) or private.can_read_topic(id)
  );

-- Teacher only. A student's self-made exam is written by the server, so that
-- its answers can stay hidden until the student submits.
do $$
declare
  t text;
begin
  foreach t in array array[
    'question_bank', 'exams', 'exam_questions', 'exam_answer_keys'
  ] loop
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "teacher does everything" on public.%I
         for all to authenticated
         using (owner_id = (select auth.uid()) and (select private.is_teacher()))
         with check (owner_id = (select auth.uid()) and (select private.is_teacher()))', t);
  end loop;
end;
$$;

create policy "own or published to my class" on public.exams
  for select to authenticated using (
    owner_id = (select auth.uid())
    or (status <> 'draft' and private.is_member(classroom_id))
  );
-- Questions appear only once the server has started the student's attempt.
create policy "read after starting" on public.exam_questions
  for select to authenticated using (private.has_attempt(exam_id));
create policy "read after submitting" on public.exam_answer_keys
  for select to authenticated using (private.has_submitted(question_id));

-- Timing and marks are controlled by the server, so there is no write grant.
grant select on public.exam_attempts, public.attempt_answers to authenticated;
create policy "student or exam owner reads" on public.exam_attempts
  for select to authenticated using (
    student_id = (select auth.uid()) or private.owns_exam(exam_id)
  );
create policy "student or exam owner reads" on public.attempt_answers
  for select to authenticated using (
    student_id = (select auth.uid()) or private.owns_exam(exam_id)
  );

-- Usage is written by the server. ai_cache has no policy: server only.
grant select on public.ai_usage to authenticated;
create policy "read own usage" on public.ai_usage
  for select to authenticated using (user_id = (select auth.uid()));

-- Onboarding ----------------------------------------------------------------

-- The only way to get a role. The primary key makes a second call fail.
create function public.complete_onboarding(
  p_role public.user_role,
  p_name text,
  p_language public.app_language,
  p_timezone text,
  p_is_adult boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = 'insufficient_privilege';
  end if;
  if p_is_adult is not true then
    raise exception 'EasyPrep is for people aged 18 or over'
      using errcode = 'check_violation';
  end if;
  insert into public.profiles (id, role, name, language, timezone, adult_confirmed_at)
  values (auth.uid(), p_role, btrim(p_name), p_language, p_timezone, now());
end;
$$;
revoke all on function public.complete_onboarding from public, anon;
grant execute on function public.complete_onboarding to authenticated;

-- Files ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents', 'documents', false, 10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 50 MB per person, because the whole free project has 1 GB.
create function private.has_storage_left()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0) < 52428800
  from storage.objects
  where bucket_id = 'documents'
    and name like (select auth.uid())::text || '/%';
$$;
revoke all on function private.has_storage_left() from public;
grant execute on function private.has_storage_left() to authenticated;

-- Files are "<user id>/<file>", one level deep, so that deleting an account can
-- find them all. There is no update policy: files are never replaced.
create policy "documents: read own" on storage.objects
  for select to authenticated using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "documents: add own" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and cardinality(storage.foldername(name)) = 1
    and (select private.has_profile())
    and (select private.has_storage_left())
  );
create policy "documents: delete own" on storage.objects
  for delete to authenticated using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
