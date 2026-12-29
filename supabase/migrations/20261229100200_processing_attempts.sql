-- From the Phase 3 review: a file that stops its worker every time must fail in
-- the end, instead of starting again for ever.
alter table public.documents add column attempts integer not null default 0;

create or replace function public.claim_document(p_document uuid, p_owner uuid)
returns setof public.documents
language sql
set search_path = ''
as $$
  update public.documents set
    -- Three workers were stopped, and none could say why.
    status = case
      when attempts >= 3 then 'failed'
      when extracted_text is null and source_text is null then 'extracting'
      else 'structuring'
    end::public.document_status,
    error_code = case when attempts >= 3 then 'crashed' end,
    attempts = attempts + 1,
    processing_token = gen_random_uuid(),
    processing_started_at = case when attempts < 3 then now() end
  where id = p_document and owner_id = p_owner
    and status in ('uploaded', 'extracting', 'structuring')
    and (processing_started_at is null
      or processing_started_at < now() - interval '330 seconds')
  returning *;
$$;
