-- The full EasyPrep schema. See docs/DATABASE.md for the diagram and reasons.
--
-- Two patterns are used everywhere:
--   1. Every private row has an owner_id, so its policy is a plain comparison.
--   2. Children point at (parent id, owner_id) together, so nobody can attach
--      a row to something that belongs to another user.

create extension if not exists vector with schema extensions;

-- Nothing is reachable through the API unless a grant below says so.
alter default privileges in schema public
  revoke all on tables from anon, authenticated;
alter default privileges in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges revoke execute on functions from public;
alter default privileges in schema public
  revoke execute on functions from anon, authenticated;

-- Helpers for policies. This schema is not exposed by the API.
create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create type public.user_role as enum ('student', 'teacher');
create type public.app_language as enum ('en', 'bn');
create type public.syllabus_status as enum ('draft', 'published', 'archived');
create type public.document_kind as enum ('syllabus', 'paper', 'material');
create type public.document_status as enum
  ('uploaded', 'extracting', 'structuring', 'review', 'ready', 'failed');
create type public.question_type as enum
  ('mcq', 'short', 'broad', 'true_false', 'fill_blank', 'scenario');
create type public.difficulty as enum ('easy', 'medium', 'hard');
create type public.review_status as enum ('draft', 'reviewed');
create type public.exam_status as enum ('draft', 'published', 'closed');
create type public.chat_role as enum ('user', 'assistant');
create type public.repeat_rule as enum ('once', 'daily', 'weekly');
create type public.ai_call_status as enum
  ('success', 'cached', 'error', 'quota_exceeded');

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Users ---------------------------------------------------------------------

-- A row exists only after onboarding, so "has a profile" means "may use the app".
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  language public.app_language not null default 'en',
  timezone text not null default 'UTC' check (char_length(timezone) <= 64),
  adult_confirmed_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function private.check_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from pg_catalog.pg_timezone_names where name = new.timezone
  ) then
    raise exception 'Unknown timezone' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger check_timezone
  before insert or update of timezone on public.profiles
  for each row execute function private.check_timezone();

-- Classes -------------------------------------------------------------------

create table public.classrooms (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{6,12}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, teacher_id)
);
create index on public.classrooms (teacher_id);

create table public.classroom_members (
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (classroom_id, student_id)
);
create index on public.classroom_members (student_id);

-- Syllabus ------------------------------------------------------------------

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index on public.subjects (owner_id);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid,
  -- Set by a teacher to share the document with a class.
  classroom_id uuid,
  kind public.document_kind not null,
  status public.document_status not null default 'uploaded',
  error_code text,
  file_name text not null check (char_length(file_name) between 1 and 255),
  -- A document is either an uploaded file or pasted text.
  storage_path text unique,
  source_text text check (char_length(source_text) <= 200000),
  mime_type text,
  size_bytes integer check (size_bytes between 1 and 10485760),
  page_count integer check (page_count > 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  -- The same file twice in one subject would count its questions twice.
  unique nulls not distinct (owner_id, subject_id, sha256),
  check (num_nonnulls(storage_path, source_text) = 1),
  check (split_part(storage_path, '/', 1) = owner_id::text),
  foreign key (subject_id, owner_id)
    references public.subjects (id, owner_id) on delete cascade,
  foreign key (classroom_id, owner_id)
    references public.classrooms (id, teacher_id) on delete set null (classroom_id)
);
create index on public.documents (subject_id, owner_id);
create index on public.documents (classroom_id, owner_id);

create table public.syllabi (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null,
  classroom_id uuid,
  document_id uuid,
  version integer not null default 1 check (version > 0),
  status public.syllabus_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (subject_id, version),
  foreign key (subject_id, owner_id)
    references public.subjects (id, owner_id) on delete cascade,
  foreign key (classroom_id, owner_id)
    references public.classrooms (id, teacher_id) on delete set null (classroom_id),
  foreign key (document_id, owner_id)
    references public.documents (id, owner_id) on delete set null (document_id)
);
create index on public.syllabi (owner_id);
create index on public.syllabi (subject_id, owner_id);
create index on public.syllabi (classroom_id, owner_id);
create index on public.syllabi (document_id, owner_id);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  syllabus_id uuid not null,
  position integer not null default 0,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (syllabus_id, owner_id)
    references public.syllabi (id, owner_id) on delete cascade
);
create index on public.chapters (owner_id);
create index on public.chapters (syllabus_id, owner_id);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  chapter_id uuid not null,
  position integer not null default 0,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text check (char_length(description) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (chapter_id, owner_id)
    references public.chapters (id, owner_id) on delete cascade
);
create index on public.topics (owner_id);
create index on public.topics (chapter_id, owner_id);

-- Papers --------------------------------------------------------------------

create table public.papers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null,
  -- Deleting the file frees storage but keeps the reviewed questions.
  -- Unique, so processing a document again cannot create a second paper.
  document_id uuid unique,
  exam_name text check (char_length(exam_name) <= 200),
  year smallint check (year between 1950 and 2100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (subject_id, owner_id)
    references public.subjects (id, owner_id) on delete cascade,
  foreign key (document_id, owner_id)
    references public.documents (id, owner_id) on delete set null (document_id)
);
create index on public.papers (owner_id);
create index on public.papers (subject_id, owner_id);
create index on public.papers (document_id, owner_id);

create table public.extracted_questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  paper_id uuid not null,
  position integer not null default 0,
  -- As printed, such as "3(b)". Unknown values stay null, never invented.
  number text check (char_length(number) <= 20),
  body text not null check (char_length(body) between 1 and 10000),
  type public.question_type,
  marks numeric(6, 2) check (marks >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (paper_id, owner_id)
    references public.papers (id, owner_id) on delete cascade
);
create index on public.extracted_questions (owner_id);
create index on public.extracted_questions (paper_id, owner_id);

-- Analysis ------------------------------------------------------------------

-- The topic may belong to a teacher's syllabus, so the policy checks that the
-- student can see it instead of a shared owner.
create table public.question_topics (
  question_id uuid not null,
  topic_id uuid not null references public.topics (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  confidence real not null check (confidence between 0 and 1),
  confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (question_id, topic_id),
  foreign key (question_id, owner_id)
    references public.extracted_questions (id, owner_id) on delete cascade
);
create index on public.question_topics (question_id, owner_id);
create index on public.question_topics (topic_id);
create index on public.question_topics (owner_id);

create table public.topic_stats (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete cascade,
  papers_with_topic integer not null check (papers_with_topic >= 0),
  total_papers integer not null check (total_papers >= papers_with_topic),
  total_marks numeric(8, 2) check (total_marks >= 0),
  score numeric(5, 4) not null check (score between 0 and 1),
  stars smallint not null check (stars between 0 and 5),
  computed_at timestamptz not null default now(),
  primary key (owner_id, topic_id)
);
create index on public.topic_stats (topic_id);

-- Chat ----------------------------------------------------------------------

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  document_id uuid not null,
  position integer not null check (position >= 0),
  page integer check (page > 0),
  content text not null check (char_length(content) between 1 and 8000),
  -- Null when embeddings were unavailable; text search still works then.
  embedding extensions.vector(768),
  -- "simple" does no English word stemming, so it also works for Bangla.
  search tsvector generated always as (to_tsvector('simple', content)) stored,
  created_at timestamptz not null default now(),
  unique (document_id, position),
  foreign key (document_id, owner_id)
    references public.documents (id, owner_id) on delete cascade
);
create index on public.document_chunks (owner_id);
create index on public.document_chunks (document_id, owner_id);
create index on public.document_chunks using gin (search);

create table public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (subject_id, owner_id)
    references public.subjects (id, owner_id) on delete set null (subject_id)
);
create index on public.chat_threads (owner_id, updated_at desc);
create index on public.chat_threads (subject_id, owner_id);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  thread_id uuid not null,
  role public.chat_role not null,
  content text not null check (char_length(content) <= 40000),
  citations jsonb not null default '[]' check (jsonb_typeof(citations) = 'array'),
  created_at timestamptz not null default now(),
  foreign key (thread_id, owner_id)
    references public.chat_threads (id, owner_id) on delete cascade
);
create index on public.chat_messages (owner_id);
create index on public.chat_messages (thread_id, owner_id);

-- Routine -------------------------------------------------------------------

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  exam_date date,
  minutes_per_day integer check (minutes_per_day between 1 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index on public.routines (owner_id);

create table public.routine_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  routine_id uuid not null,
  topic_id uuid references public.topics (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  position integer not null default 0,
  minutes integer check (minutes between 1 and 1440),
  repeat public.repeat_rule not null default 'once',
  -- ISO weekdays: 1 is Monday, 7 is Sunday.
  weekdays smallint[] not null default '{}',
  starts_on date not null,
  -- Editing a repeating task ends the old one, so its history stays.
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  check (ends_on >= starts_on),
  check (weekdays <@ '{1,2,3,4,5,6,7}'::smallint[]),
  check ((repeat = 'weekly') = (cardinality(weekdays) > 0)),
  foreign key (routine_id, owner_id)
    references public.routines (id, owner_id) on delete cascade
);
create index on public.routine_tasks (owner_id, starts_on);
create index on public.routine_tasks (routine_id, owner_id);
create index on public.routine_tasks (topic_id);

create table public.task_completions (
  task_id uuid not null,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  done_on date not null,
  created_at timestamptz not null default now(),
  -- One tick per task per day, however often it is sent.
  primary key (task_id, done_on),
  foreign key (task_id, owner_id)
    references public.routine_tasks (id, owner_id) on delete cascade
);
create index on public.task_completions (task_id, owner_id);
create index on public.task_completions (owner_id, done_on);

-- Practice ------------------------------------------------------------------

create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  topic_id uuid references public.topics (id) on delete set null,
  front text not null check (char_length(btrim(front)) between 1 and 1000),
  back text not null check (char_length(btrim(back)) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index on public.flashcards (owner_id);
create index on public.flashcards (topic_id);

create table public.flashcard_reviews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  flashcard_id uuid not null,
  rating smallint not null check (rating between 1 and 4),
  interval_days integer not null check (interval_days >= 0),
  due_on date not null,
  reviewed_at timestamptz not null default now(),
  foreign key (flashcard_id, owner_id)
    references public.flashcards (id, owner_id) on delete cascade
);
create index on public.flashcard_reviews (owner_id, due_on);
create index on public.flashcard_reviews (flashcard_id, owner_id);

-- Exams ---------------------------------------------------------------------

-- Readable by its teacher only, so it can hold answers.
create table public.question_bank (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  topic_id uuid references public.topics (id) on delete set null,
  status public.review_status not null default 'draft',
  type public.question_type not null,
  difficulty public.difficulty not null,
  prompt text not null check (char_length(btrim(prompt)) between 1 and 5000),
  options jsonb check (jsonb_typeof(options) = 'array'),
  answer jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((type = 'mcq') = (options is not null))
);
create index on public.question_bank (owner_id);
create index on public.question_bank (topic_id);

-- owner_id is a teacher, or a student practising with self-made questions.
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  classroom_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  instructions text check (char_length(instructions) <= 4000),
  duration_minutes integer check (duration_minutes between 1 and 600),
  status public.exam_status not null default 'draft',
  opens_at timestamptz,
  closes_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  check (closes_at > opens_at),
  foreign key (classroom_id, owner_id)
    references public.classrooms (id, teacher_id) on delete set null (classroom_id)
);
create index on public.exams (owner_id);
create index on public.exams (classroom_id, owner_id);

create table public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  exam_id uuid not null,
  topic_id uuid references public.topics (id) on delete set null,
  position integer not null default 0,
  type public.question_type not null,
  difficulty public.difficulty not null,
  prompt text not null check (char_length(btrim(prompt)) between 1 and 5000),
  options jsonb check (jsonb_typeof(options) = 'array'),
  marks numeric(6, 2) not null check (marks > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (id, exam_id),
  check ((type = 'mcq') = (options is not null)),
  foreign key (exam_id, owner_id)
    references public.exams (id, owner_id) on delete cascade
);
create index on public.exam_questions (owner_id);
create index on public.exam_questions (exam_id, owner_id);
create index on public.exam_questions (topic_id);

-- RLS hides rows, not columns, so answers live in their own table.
create table public.exam_answer_keys (
  question_id uuid primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  answer jsonb not null,
  explanation text check (char_length(explanation) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (question_id, owner_id)
    references public.exam_questions (id, owner_id) on delete cascade
);
create index on public.exam_answer_keys (question_id, owner_id);
create index on public.exam_answer_keys (owner_id);

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  deadline_at timestamptz,
  submitted_at timestamptz,
  score numeric(8, 2) check (score >= 0),
  unique (exam_id, student_id),
  unique (id, student_id),
  unique (id, exam_id),
  check (deadline_at > started_at),
  check (submitted_at >= started_at)
);
create index on public.exam_attempts (student_id);

create table public.attempt_answers (
  attempt_id uuid not null,
  question_id uuid not null,
  exam_id uuid not null,
  student_id uuid not null references public.profiles (id) on delete cascade,
  response jsonb,
  awarded_marks numeric(6, 2) check (awarded_marks >= 0),
  updated_at timestamptz not null default now(),
  primary key (attempt_id, question_id),
  foreign key (attempt_id, student_id)
    references public.exam_attempts (id, student_id) on delete cascade,
  -- Both must belong to the same exam.
  foreign key (attempt_id, exam_id)
    references public.exam_attempts (id, exam_id) on delete cascade,
  foreign key (question_id, exam_id)
    references public.exam_questions (id, exam_id) on delete cascade
);
create index on public.attempt_answers (attempt_id, student_id);
create index on public.attempt_answers (attempt_id, exam_id);
create index on public.attempt_answers (question_id, exam_id);
create index on public.attempt_answers (student_id);

-- System --------------------------------------------------------------------

-- No prompt content. The row outlives its user, so that deleting an account
-- does not give back part of the app-wide daily AI budget.
create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  feature text not null check (char_length(feature) <= 50),
  model text not null check (char_length(model) <= 100),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  latency_ms integer check (latency_ms >= 0),
  status public.ai_call_status not null,
  created_at timestamptz not null default now()
);
create index on public.ai_usage (user_id, created_at);
create index on public.ai_usage (created_at);

-- user_id is part of the key, so private results are never shared.
create table public.ai_cache (
  key text not null check (key ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  response jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (user_id, key)
);
create index on public.ai_cache (expires_at);

do $$
declare
  t text;
begin
  for t in
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'updated_at'
  loop
    execute format(
      'create trigger touch_updated_at before update on public.%I
         for each row execute function private.touch_updated_at()', t);
  end loop;
end;
$$;
