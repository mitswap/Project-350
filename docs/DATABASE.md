# Database

All changes are files in `supabase/migrations`. After adding one, push it to
easyprep-dev and run `npm run db:types`.

## Diagram

Every table also has an owner (`owner_id`, `teacher_id`, `student_id` or
`user_id`) pointing at `profiles`. Those lines are left out where they add nothing.

```mermaid
erDiagram
  auth_users ||--o| profiles : "after onboarding"
  profiles ||--o{ classrooms : teaches
  classrooms ||--o{ classroom_members : has
  profiles ||--o{ classroom_members : joins

  profiles ||--o{ subjects : owns
  subjects ||--o{ syllabi : "versions of"
  classrooms |o--o{ syllabi : "shared with"
  syllabi ||--o{ chapters : has
  chapters ||--o{ topics : has

  subjects |o--o{ documents : has
  classrooms |o--o{ documents : "shared with"
  documents |o--o{ syllabi : "source of"
  documents |o--o| papers : "source of"
  subjects ||--o{ papers : has
  papers ||--o{ extracted_questions : has
  extracted_questions ||--o{ question_topics : "matched by"
  topics ||--o{ question_topics : "matched to"
  topics ||--o{ topic_stats : "rated per student"

  documents ||--o{ document_chunks : "split into"
  subjects |o--o{ chat_threads : about
  chat_threads ||--o{ chat_messages : has

  routines ||--o{ routine_tasks : has
  routine_tasks ||--o{ task_completions : "ticked per day"
  topics |o--o{ routine_tasks : about
  topics |o--o{ flashcards : about
  flashcards ||--o{ flashcard_reviews : has

  topics |o--o{ question_bank : about
  classrooms |o--o{ exams : "given to"
  exams ||--o{ exam_questions : has
  exam_questions ||--|| exam_answer_keys : "answer kept apart"
  exams ||--o{ exam_attempts : "taken as"
  exam_attempts ||--o{ attempt_answers : has
  exam_questions ||--o{ attempt_answers : answers

  profiles |o--o{ ai_usage : uses
  profiles ||--o{ ai_cache : "private to"
```

## Rules

- **Nothing is open by default.** Every table has row level security, and API
  roles get only the grants in `20261229000100_access.sql`. A new table needs
  both. `tests/db/isolation.test.ts` reads the table list from the API and fails
  for a table that it has no seeded rows for.
- **Same owner all the way down.** Children point at `(parent id, owner_id)`, so
  nobody can attach a row to another user's row. Topics are the exception, because
  a student works with the teacher's topics. `question_topics` checks that the
  student can see the topic. Tasks, flashcards and questions only store its id,
  which reveals nothing about it.
- **Stars are not stored.** `analyse()` (`src/lib/analysis/analyse.ts`) computes them from
  the saved questions whenever they are shown, so they cannot be out of date. The table
  `topic_stats` is unused since Phase 4. It is empty in production, and can be dropped
  when the owner agrees.
- **Matching** (`src/lib/analysis/match.ts`): each question stores the syllabus it was last
  compared with (`matched_syllabus_id`). If that is not the one in use, the question
  waits. `claim_matching()` lets one worker at a time work on a subject, for 330 seconds.
  `save_matches()` saves a batch and skips what was answered in the meantime, so a slow
  job cannot undo a correction. `set_question_topic()` is the student's correction.
- **The student's decisions** outlive the syllabus: `chosen_topic` keeps the title, and a
  topic with the same title in another version gets the question back. After "not in the
  syllabus", AI can only suggest a topic in a new version, never count it.
- `matched_syllabus_id` names no owner, like the topic ids: in Phase 7 a student's
  questions are compared with a teacher's syllabus.
- **The role** is set by `complete_onboarding()`, once. There is no update grant
  on it. Server code reads it from `profiles`, never from the login token.
- **Answers** are in `exam_answer_keys`. A student can read exam questions only
  after the server starts their attempt, and answers only after they submit. Both stay readable afterwards, even
  outside the class, so that students keep their results. Phase 8 must decide
  whether a class exam should hold back answers until it closes.
- **Files** are in the private bucket `documents` as `<user id>/<file>`: 10 MB
  each, never replaced. Uploads stop once a person has stored 50 MB; the check runs
  before each upload, so the last ones can go a little over. The app removes what is
  over 50 MB when it registers a file, but somebody who calls the Storage API directly
  could still upload several at once (Phase 9: rate limits). Signed upload links
  are refused, because they would skip that check. Files must be deleted through the
  Storage API, because SQL would leave them behind.
- **Reading a document** (`src/lib/documents/pipeline.ts`): `claim_document()` lets one
  worker at a time work on it, for 330 seconds, and gives up after three stopped ones. Each step is saved, so the next worker
  continues where the last one stopped. `draft` holds the unreviewed result until
  `save_paper()` or `save_syllabus()` stores all of it, once.
- **AI quota:** `claim_ai_call()` counts and reserves a request in one step, for the
  user and for the model. The day starts at midnight Pacific time, like Google's.
- **Which syllabus counts:** the one with the highest version of its subject.
- **AI cache:** each answer is kept for 30 days, for its user only. Deleting a document,
  a subject or the account clears it.
- **Searching the material:** saved documents are split into chunks of one page or less
  (`src/lib/tutor/chunks.ts`), once (`indexed_at`, `save_chunks()`). Between the pages of
  `extracted_text` stands a form feed, so that an answer can name the page. It is null for
  pasted text and for files read before Phase 5. `search_chunks()` runs as the user, so row
  level security decides what can be found, and the server's own key may not call it. It
  combines text search (rare words count more) with embeddings, if there are any.
- **Citations** in `chat_messages` name a chunk but do not copy its text, so a deleted
  document is gone from old chats too. What the tutor wrote about it stays.
- **Notes** (kind `material`) are only for the tutor and need no review.
- **Embeddings** have 768 dimensions. They need a Google key; without one the column is null
  and the search uses words only. Documents are not embedded later by themselves: after
  adding a key, set `indexed_at` to null, and the next question does it. There is no vector index on purpose: a
  search covers one user's or class's chunks, where an exact scan is fast.

## Deleting

| Deleted                 | What happens                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------- |
| Account                 | The profile with every row, then the files, then the login. `ai_usage` stays, unnamed  |
| Teacher's account/class | Members and attempts go; syllabi and exams of a deleted class stay with the owner      |
| Subject                 | Its syllabi, documents and papers                                                      |
| Document (database)     | Its chunks. The paper with the reviewed questions stays                                |
| Document (in the app)   | Also its paper or syllabus, and the file. "Delete only the file" keeps everything else |
| Topic                   | Its matches and stars. Tasks, flashcards and questions stay without a topic            |

## Trade-off: emails are not confirmed

Supabase's free email service sends about 2 messages an hour, and only to
project members, so confirmation is off. Anyone can therefore sign up with an
address that is not theirs. What limits the damage:

- At the first Google login to an account, any older password is replaced and all
  sessions end (`src/lib/auth/google.ts`), so whoever registered the address
  first is locked out. An access token they already hold works for up to an hour.
- What they entered before, such as the role, stays. The real owner can delete the
  account and start again.
- An address owner who never uses Google cannot reclaim it without an email
  service. Turn confirmation on when one is set up.
