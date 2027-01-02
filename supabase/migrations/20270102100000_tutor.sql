-- Phase 5: the tutor. Only additions, so the live app keeps working.

-- When the document was split into chunks. Null: the tutor cannot search it yet.
alter table public.documents add column indexed_at timestamptz;
-- The student stopped this answer, so it is not complete.
alter table public.chat_messages
  add column stopped boolean not null default false;

-- Saves all chunks of a document, once. A second worker changes nothing.
create function public.save_chunks(
  p_document uuid, p_owner uuid, p_chunks jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.documents
  where id = p_document and owner_id = p_owner
    and status = 'ready' and indexed_at is null
  for update;
  if not found then return; end if;

  delete from public.document_chunks where document_id = p_document;
  insert into public.document_chunks
    (owner_id, document_id, position, page, content, embedding)
  select p_owner, p_document, n - 1, (c ->> 'page')::integer, c ->> 'content',
    (c ->> 'embedding')::extensions.vector(768)
  from jsonb_array_elements(p_chunks) with ordinality as t (c, n);
  update public.documents set indexed_at = now() where id = p_document;
end;
$$;
revoke all on function public.save_chunks from public, anon, authenticated;
grant execute on function public.save_chunks to service_role;

-- The parts of the material that fit a question best. It runs as the user, so row
-- level security decides which chunks exist at all: the user's own, and those that a
-- teacher shared with their class. Without a subject it searches all of them.
--
-- p_terms are beginnings of words. A rare word counts more than a common one. With an
-- embedding, the order by words and the order by meaning are combined (reciprocal
-- rank fusion). Material that is small enough is returned whole, because words do not
-- match between a Bangla question and an English file.
create function public.search_chunks(
  p_subject uuid,
  p_terms text[],
  p_embedding extensions.vector(768) default null,
  p_limit integer default 6
)
returns table (
  id uuid, document_id uuid, owner_id uuid, kind public.document_kind,
  file_name text, exam_name text, exam_year smallint, page integer, content text
)
language sql stable
set search_path = ''
as $$
  with mine as materialized (
    select c.id, c.document_id, c.owner_id, c.position, c.page, c.content,
      c.search, c.embedding, d.kind, d.file_name
    from public.document_chunks c
    join public.documents d on d.id = c.document_id
    where d.status = 'ready'
      and (p_subject is null or d.subject_id = p_subject)
      -- An older version of a syllabus would contradict the one in use.
      and not exists (
        select 1 from public.syllabi old
        join public.syllabi newer on newer.subject_id = old.subject_id
          and newer.version > old.version
        where old.document_id = d.id
      )
  ),
  total as (select count(*) as n from mine),
  hits as (
    select m.id, t.term
    from mine m
    join unnest(p_terms[1:20]) as t (term)
      on m.search @@ to_tsquery('simple', quote_literal(t.term) || ':*')
  ),
  weights as (
    select h.term, ln(1 + (select n from total)::numeric / count(*)) as weight
    from hits h group by h.term
  ),
  by_words as (
    select h.id, row_number() over (order by sum(w.weight) desc, h.id) as place
    from hits h join weights w on w.term = h.term
    group by h.id
  ),
  by_meaning as (
    select m.id, row_number() over (
      order by m.embedding operator(extensions.<=>) p_embedding, m.id) as place
    from mine m
    where p_embedding is not null and m.embedding is not null
  )
  select m.id, m.document_id, m.owner_id, m.kind, m.file_name,
    p.exam_name, p.year, m.page, m.content
  from mine m
  left join by_words w on w.id = m.id
  left join by_meaning v on v.id = m.id
  left join public.papers p on p.document_id = m.document_id
  where w.id is not null or v.id is not null
    or (select n from total) <= p_limit
  order by coalesce(1.0 / (60 + w.place), 0) + coalesce(1.0 / (60 + v.place), 0)
    desc, m.document_id, m.position
  limit least(p_limit, 20);
$$;
-- Not for the server's own key, which skips row level security.
revoke all on function public.search_chunks from public, anon, service_role;
grant execute on function public.search_chunks to authenticated;
