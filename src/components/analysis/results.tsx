"use client";

import { ListChecks } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { CountUp } from "@/components/motion/count-up";
import { StaggerList } from "@/components/motion/stagger-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip, Chips } from "@/components/ui/chips";
import { Disclosure } from "@/components/ui/disclosure";
import { Field, SelectField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { StarRating } from "@/components/ui/star-rating";
import { StatePanel } from "@/components/ui/state-panel";
import {
  filterTopics,
  NO_FILTERS,
  type Analysis,
  type Filters,
  type RatedTopic,
  type Source,
  type Topic,
} from "@/lib/analysis/analyse";
import { QUESTION_TYPES } from "@/lib/documents/draft";
import type { Stars } from "@/lib/topic-score";
import { plural } from "@/lib/utils";
import { Heatmap } from "./heatmap";
import { QuestionItem } from "./question-item";
import { TopicPicker } from "./topic-picker";

const STARS: Stars[] = [5, 4, 3, 2, 1, 0];
const SHOWN_AT_FIRST = 10;
const MESSAGE_MS = 8_000;
const starLabel = (stars: Stars) =>
  stars === 0 ? "Not seen yet" : plural(stars, "star");

type Shared = {
  analysis: Analysis;
  syllabus: Topic[];
  onSaved: (message: string) => void;
};

export function Results({
  subjectId,
  analysis,
  syllabus,
  chart,
}: {
  subjectId: string;
  analysis: Analysis;
  syllabus: Topic[];
  chart: ReactNode;
}) {
  const [saved, setSaved] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(""), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [saved]);
  const shared = { analysis, syllabus, onSaved: setSaved };
  const visible = filterTopics(analysis.topics, filters);
  const hasRatings = analysis.topics.some(({ stars }) => stars > 0);

  return (
    <>
      {/* Always present, so that screen readers announce a new message. Floating,
          because the corrected question can be far down the page. */}
      <div
        role="status"
        className="fixed inset-x-0 bottom-20 z-30 mx-auto max-w-xl gutter empty:hidden md:bottom-6"
      >
        {saved && <Message kind="success">{saved}</Message>}
      </div>

      <QuestionList
        title={`Questions to check (${analysis.toCheck.length})`}
        questions={analysis.toCheck}
        isGuess
        {...shared}
      >
        AI was not sure about these. They count only after you choose a topic.
      </QuestionList>

      <QuestionList
        title={`Questions without a topic (${analysis.pending.length})`}
        questions={analysis.pending}
        {...shared}
      >
        AI has not looked at these yet. You can also choose their topics
        yourself.
      </QuestionList>

      {hasRatings && (
        <Button asChild variant="glass" className="self-start">
          <Link href={`/student/subjects/${subjectId}/topics/must-study`}>
            <ListChecks aria-hidden /> Must-study list
          </Link>
        </Button>
      )}
      {chart}

      <section aria-labelledby="topics" className="flex flex-col gap-4">
        <h2 id="topics" className="text-2xl font-semibold">
          Topics
        </h2>
        <FilterBar
          analysis={analysis}
          syllabus={syllabus}
          filters={filters}
          onChange={(change) => setFilters({ ...filters, ...change })}
        />
        <p role="status" className="text-muted">
          Showing {visible.length} of {plural(analysis.topics.length, "topic")}.
          Filters never change a rating.
        </p>
        {visible.length === 0 && (
          <StatePanel
            kind="empty"
            title="No topics match"
            action={
              <Button onClick={() => setFilters(NO_FILTERS)}>
                Clear all filters
              </Button>
            }
          />
        )}
        {STARS.map((stars) => {
          const group = visible.filter((topic) => topic.stars === stars);
          if (group.length === 0) return null;
          return (
            <section
              key={stars}
              aria-labelledby={`stars-${stars}`}
              className="flex flex-col gap-3"
            >
              <h3 id={`stars-${stars}`} className="text-xl font-semibold">
                {starLabel(stars)}{" "}
                <span className="font-normal text-muted">({group.length})</span>
              </h3>
              <StaggerList
                className="flex flex-col gap-3"
                items={group.map((topic) => ({
                  key: topic.id,
                  content: <TopicCard topic={topic} {...shared} />,
                }))}
              />
            </section>
          );
        })}
      </section>

      <Heatmap topics={visible} years={analysis.years} />

      <QuestionList
        title={`Not in the syllabus (${analysis.outside.length})`}
        questions={analysis.outside}
        {...shared}
      >
        You marked these as not in the syllabus, so they have no topic.
      </QuestionList>
    </>
  );
}

function QuestionList({
  title,
  questions,
  isGuess,
  syllabus,
  onSaved,
  children,
}: Shared & {
  title: string;
  questions: Source[];
  isGuess?: boolean;
  children: string;
}) {
  const [showAll, setShowAll] = useState(false);
  if (questions.length === 0) return null;
  const shown = showAll ? questions : questions.slice(0, SHOWN_AT_FIRST);
  const titleOf = (id: string) =>
    syllabus.find((topic) => topic.id === id)?.title;
  return (
    <Disclosure summary={<h2 className="text-xl font-semibold">{title}</h2>}>
      <p className="text-muted">{children}</p>
      <ul className="mt-2 flex flex-col">
        {shown.map((question) => (
          <li key={question.id} className="border-line py-4 not-last:border-b">
            <QuestionItem question={question}>
              {isGuess && (
                <p className="mb-2">
                  {question.topicId ? (
                    <>
                      AI suggests <strong>{titleOf(question.topicId)}</strong>.
                    </>
                  ) : (
                    "AI found no topic for this."
                  )}
                </p>
              )}
              <TopicPicker
                question={question}
                syllabus={syllabus}
                isGuess={isGuess}
                onSaved={onSaved}
              />
            </QuestionItem>
          </li>
        ))}
      </ul>
      {shown.length < questions.length && (
        <Button variant="glass" onClick={() => setShowAll(true)}>
          Show all {questions.length}
        </Button>
      )}
    </Disclosure>
  );
}

function TopicCard({
  topic,
  analysis,
  syllabus,
  onSaved,
}: Shared & { topic: RatedTopic }) {
  const { paperCount, usesMarks, highestMarks } = analysis;
  return (
    <Disclosure
      summary={
        <span className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <span className="min-w-0 flex-1 basis-48">
            <span className="block text-lg font-semibold">{topic.title}</span>
            <span className="block text-sm text-muted">{topic.chapter}</span>
          </span>
          <span className="flex items-center gap-3">
            <StarRating stars={topic.stars} />
            {topic.stars > 0 && (
              <span className="text-muted">
                <span className="sr-only">Score </span>
                <CountUp value={topic.score} decimals={2} />
              </span>
            )}
          </span>
        </span>
      }
    >
      <h4 className="font-semibold">Why this rating?</h4>
      {topic.sources.length === 0 ? (
        <p className="mt-1 text-muted">
          Not seen yet: no counted question in your past papers is about this
          topic.
        </p>
      ) : (
        <>
          <p className="mt-1 text-muted">
            In {topic.paperCount} of {plural(paperCount, "paper")}
            {usesMarks &&
              `, worth ${plural(topic.totalMarks, "mark")} in total (the highest of any topic is ${highestMarks})`}
            .{" "}
            {usesMarks
              ? "How often it appears counts most, then marks, then how recent it is."
              : "No marks are known, so only how often and how recently it appears count."}
          </p>
          <ul className="mt-2 flex flex-col">
            {topic.sources.map((question) => (
              <li
                key={question.id}
                className="border-line py-4 not-last:border-b"
              >
                <QuestionItem question={question}>
                  <Badge className="mb-2 self-start">
                    {question.confirmed
                      ? "Topic chosen by you"
                      : "Topic found by AI"}
                  </Badge>
                  <TopicPicker
                    question={question}
                    syllabus={syllabus}
                    onSaved={onSaved}
                  />
                </QuestionItem>
              </li>
            ))}
          </ul>
        </>
      )}
    </Disclosure>
  );
}

function FilterBar({
  analysis,
  syllabus,
  filters,
  onChange,
}: {
  analysis: Analysis;
  syllabus: Topic[];
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
}) {
  const chapters = new Map(
    syllabus.map(({ chapterId, chapter }) => [chapterId, chapter]),
  );
  const types = new Set(
    analysis.topics.flatMap(({ sources }) => sources.map(({ type }) => type)),
  );
  return (
    <Card solid className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex flex-col gap-2">
        <p id="filter-stars" className="font-medium">
          Stars
        </p>
        <Chips
          type="multiple"
          aria-labelledby="filter-stars"
          value={filters.stars.map(String)}
          onValueChange={(next: string[]) =>
            onChange({
              stars: STARS.filter((stars) => next.includes(String(stars))),
            })
          }
        >
          {STARS.map((stars) => (
            <Chip key={stars} value={String(stars)}>
              {starLabel(stars)}
            </Chip>
          ))}
        </Chips>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Search topics and questions"
          type="search"
          value={filters.search}
          onChange={(event) => onChange({ search: event.target.value })}
        />
        <SelectField
          label="Chapter"
          value={filters.chapterId}
          onChange={(event) => onChange({ chapterId: event.target.value })}
        >
          <option value="">All chapters</option>
          {[...chapters].map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Asked in"
          value={filters.year}
          onChange={(event) => onChange({ year: event.target.value })}
        >
          <option value="">Any year</option>
          {analysis.years.map(({ year }) => (
            <option key={year} value={year ?? "none"}>
              {year ?? "Year unknown"}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Type of question"
          value={filters.type}
          onChange={(event) => onChange({ type: event.target.value })}
        >
          <option value="">Any type</option>
          {Object.entries(QUESTION_TYPES)
            .filter(([type]) => types.has(type))
            .map(([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
        </SelectField>
      </div>
    </Card>
  );
}
