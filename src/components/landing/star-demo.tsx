"use client";

import { useState } from "react";
import type { TopicScore } from "@/lib/topic-score";
import { CountUp } from "../motion/count-up";
import { StaggerList } from "../motion/stagger-list";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Chip, Chips } from "../ui/chips";
import { Disclosure } from "../ui/disclosure";
import { StarRating } from "../ui/star-rating";
import { StatePanel } from "../ui/state-panel";
import {
  rateSample,
  SAMPLE_PAPERS,
  SAMPLE_SUBJECT,
  SAMPLE_TOPICS,
} from "./sample-data";

const ALL_YEARS = SAMPLE_PAPERS.map(({ id }) => id);
const FILTERS = {
  all: { label: "All topics", keep: () => true },
  high: { label: "4 to 5 stars", keep: (t: TopicScore) => t.stars >= 4 },
  low: {
    label: "1 to 3 stars",
    keep: (t: TopicScore) => t.stars >= 1 && t.stars <= 3,
  },
  unseen: { label: "Not seen yet", keep: (t: TopicScore) => t.stars === 0 },
};
type Filter = keyof typeof FILTERS;

function TopicRow({
  topic,
  years,
  usesMarks,
}: {
  topic: TopicScore;
  years: string[];
  usesMarks: boolean;
}) {
  const { name, questions } = SAMPLE_TOPICS.find(
    ({ id }) => id === topic.topicId,
  )!;
  const seen = questions.filter(({ year }) => years.includes(String(year)));

  return (
    <Disclosure
      summary={
        <span className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <span className="text-lg font-semibold">{name}</span>
          <span className="flex items-center gap-3">
            <StarRating stars={topic.stars} />
            <span className="text-muted">
              {topic.stars === 0 ? (
                <span aria-hidden>Not seen yet</span>
              ) : (
                <>
                  <span className="sr-only">Score </span>
                  <CountUp value={topic.score} decimals={2} />
                </>
              )}
            </span>
          </span>
        </span>
      }
    >
      <h4 className="font-semibold">Why this rating?</h4>
      {seen.length === 0 ? (
        <p className="mt-1 text-muted">
          Not seen yet: no question in the selected papers covers this topic.
        </p>
      ) : (
        <>
          <p className="mt-1 text-muted">
            In {topic.paperCount} of {years.length} selected{" "}
            {years.length === 1 ? "paper" : "papers"}
            {usesMarks && `, worth ${topic.totalMarks} marks in total`}. Recent
            papers count slightly more.
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {seen.map(({ year, marks, text }) => (
              <li key={year} className="flex gap-3">
                <span className="font-semibold tabular-nums">{year}</span>
                <span className="flex-1">{text}</span>
                <span className="shrink-0 text-muted">{marks} marks</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Disclosure>
  );
}

export function StarDemo() {
  const [years, setYears] = useState(ALL_YEARS);
  const [filter, setFilter] = useState<Filter>("all");

  const rating = rateSample(years);
  const visible = rating.topics
    .filter(FILTERS[filter].keep)
    .sort((a, b) => b.score - a.score);

  return (
    <Card className="flex flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-xl font-semibold">{SAMPLE_SUBJECT}</h3>
        <Badge tone="accent">Sample data</Badge>
        {rating.lowConfidence && years.length > 0 && (
          <Badge>Low confidence: fewer than 3 papers</Badge>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <p id="demo-papers" className="font-medium">
          Past papers to count
        </p>
        <Chips
          type="multiple"
          aria-labelledby="demo-papers"
          value={years}
          onValueChange={(next: string[]) =>
            setYears(ALL_YEARS.filter((year) => next.includes(year)))
          }
        >
          {ALL_YEARS.map((year) => (
            <Chip key={year} value={year}>
              {year}
            </Chip>
          ))}
        </Chips>
      </div>

      <div className="flex flex-col gap-2">
        <p id="demo-filter" className="font-medium">
          Show
        </p>
        <Chips
          type="single"
          aria-labelledby="demo-filter"
          value={filter}
          // Radix sends "" when the active chip is pressed again.
          onValueChange={(next: string) => next && setFilter(next as Filter)}
        >
          {Object.entries(FILTERS).map(([key, { label }]) => (
            <Chip key={key} value={key}>
              {label}
            </Chip>
          ))}
        </Chips>
      </div>

      <p role="status" className="text-muted">
        Showing {years.length === 0 ? 0 : visible.length} of{" "}
        {SAMPLE_TOPICS.length} topics from {years.length}{" "}
        {years.length === 1 ? "paper" : "papers"}.
      </p>

      {years.length === 0 ? (
        <StatePanel
          kind="empty"
          title="No papers selected"
          action={
            <Button onClick={() => setYears(ALL_YEARS)}>
              Select all papers
            </Button>
          }
        >
          Ratings need at least one past paper.
        </StatePanel>
      ) : visible.length === 0 ? (
        <StatePanel
          kind="empty"
          title="No topics match"
          action={
            <Button onClick={() => setFilter("all")}>Show all topics</Button>
          }
        />
      ) : (
        <StaggerList
          className="flex flex-col gap-3"
          items={visible.map((topic) => ({
            key: topic.topicId,
            content: (
              <TopicRow
                topic={topic}
                years={years}
                usesMarks={rating.usesMarks}
              />
            ),
          }))}
        />
      )}

      <p className="text-muted">
        Ratings show patterns in past papers. They do not predict the exam.
      </p>
    </Card>
  );
}
