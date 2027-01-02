-- From the Phase 4 review: a student's decisions must outlive the syllabus they were
-- made in. The title is kept on the question, because deleting a syllabus deletes its
-- topics and, with them, the matches.
alter table public.extracted_questions
  add column chosen_topic text check (char_length(chosen_topic) <= 200);

create or replace function public.save_matches(
  p_owner uuid, p_syllabus uuid, p_matches jsonb
)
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
    set matched_syllabus_id = p_syllabus,
      -- "Nothing fits" stays true for as long as nothing is suggested.
      outside_syllabus = q.outside_syllabus and item ->> 'topic' is null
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

create or replace function public.set_question_topic(p_question uuid, p_topic uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  syllabus uuid;
  chosen text;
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
  if p_topic is not null then
    select t.title into chosen from public.topics t
    join public.chapters c on c.id = t.chapter_id
    where t.id = p_topic and c.syllabus_id = syllabus;
    if chosen is null then
      raise exception 'The topic is not in this syllabus'
        using errcode = 'no_data_found';
    end if;
  end if;

  update public.extracted_questions
  set matched_syllabus_id = syllabus, outside_syllabus = p_topic is null,
    chosen_topic = chosen
  where id = p_question;
  delete from public.question_topics where question_id = p_question;
  if p_topic is not null then
    insert into public.question_topics
      (question_id, topic_id, owner_id, confidence, confirmed)
    values (p_question, p_topic, me, 1, true);
  end if;
end;
$$;
