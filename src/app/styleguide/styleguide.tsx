"use client";

import { BookOpen, Home, Star, User } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CountUp } from "@/components/motion/count-up";
import { StaggerList } from "@/components/motion/stagger-list";
import { Tilt } from "@/components/motion/tilt";
import { Badge } from "@/components/ui/badge";
import { BottomNav } from "@/components/ui/bottom-nav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip, Chips } from "@/components/ui/chips";
import { Disclosure } from "@/components/ui/disclosure";
import { Field, TextAreaField } from "@/components/ui/field";
import { ProgressBar } from "@/components/ui/progress-bar";
import { StarRating } from "@/components/ui/star-rating";
import { LoadingPanel, StatePanel } from "@/components/ui/state-panel";
import { TaskTick } from "@/components/ui/task-tick";
import type { Stars } from "@/lib/topic-score";

const SWATCHES = [
  ["canvas", "bg-canvas"],
  ["surface", "bg-surface"],
  ["text", "bg-text"],
  ["muted", "bg-muted"],
  ["primary", "bg-primary"],
  ["accent", "bg-accent"],
  ["danger", "bg-danger"],
  ["star", "bg-star"],
] as const;

const RATINGS: Stars[] = [0, 1, 2, 3, 4, 5];
const WORDS = ["Algebra", "Biology", "Chemistry", "Drawing", "Economics"];

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 py-8">
      <h2 className="text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function Styleguide() {
  const [stars, setStars] = useState<Stars>(3);
  const [done, setDone] = useState(false);
  const [shown, setShown] = useState(WORDS);

  return (
    <>
      <h1 className="text-4xl font-extrabold">Styleguide</h1>
      <p className="mt-2 text-muted">
        Development only. Use the button in the header to check both themes.
      </p>

      <Block title="Colors">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SWATCHES.map(([name, color]) => (
            <li key={name} className="flex flex-col gap-2">
              <span
                className={`h-16 rounded-control border border-control ${color}`}
              />
              {name}
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Type">
        <Card solid className="flex flex-col gap-3">
          <p className="text-4xl font-bold">Five stars, five papers</p>
          <p lang="bn" className="text-4xl font-bold">
            পাঁচ তারকা, পাঁচটি প্রশ্নপত্র
          </p>
          <p>Body text for reading, on the more opaque surface.</p>
          <p lang="bn">বাইনারি সার্চ ট্রি কী? উদাহরণসহ ব্যাখ্যা কর। (১০ নম্বর)</p>
          <p className="text-muted">Muted text for supporting detail.</p>
        </Card>
      </Block>

      <Block title="Buttons and badges">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="glass">Glass</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete</Button>
          <Button disabled>Disabled</Button>
          <Badge>Neutral</Badge>
          <Badge tone="primary">Primary</Badge>
          <Badge tone="accent">Accent</Badge>
        </div>
      </Block>

      <Block title="Fields">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Subject" hint="As written on the syllabus." />
          <Field
            label="Year"
            defaultValue="20x4"
            error="Enter a year such as 2024."
          />
          <TextAreaField label="Topics" hint="One topic on each line." />
          <ProgressBar value={0.6} label="Uploading a sample" />
        </div>
      </Block>

      <Block title="Cards">
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>Glass</Card>
          <Card solid>Solid, for long text</Card>
          <Tilt>
            <Card>Tilts under the mouse</Card>
          </Tilt>
        </div>
        <Disclosure summary="Opens without JavaScript">
          Content of the disclosure.
        </Disclosure>
      </Block>

      <Block title="Stars and count-up">
        <Chips
          type="single"
          aria-label="Stars"
          value={String(stars)}
          onValueChange={(next: string) =>
            next && setStars(Number(next) as Stars)
          }
        >
          {RATINGS.map((rating) => (
            <Chip key={rating} value={String(rating)}>
              {rating}
            </Chip>
          ))}
        </Chips>
        <Card className="flex items-center gap-4">
          <StarRating stars={stars} />
          <CountUp value={stars * 20} />
        </Card>
      </Block>

      <Block title="Task tick">
        <Card solid>
          <TaskTick checked={done} onCheckedChange={setDone}>
            Revise graph traversal
          </TaskTick>
        </Card>
      </Block>

      <Block title="Animated filter">
        <Chips
          type="multiple"
          aria-label="Subjects"
          value={shown}
          onValueChange={setShown}
        >
          {WORDS.map((word) => (
            <Chip key={word} value={word}>
              {word}
            </Chip>
          ))}
        </Chips>
        <StaggerList
          className="flex flex-col gap-2"
          items={WORDS.filter((word) => shown.includes(word)).map((word) => ({
            key: word,
            content: <Card className="p-4">{word}</Card>,
          }))}
        />
      </Block>

      <Block title="States">
        <div className="grid gap-4 sm:grid-cols-2">
          <LoadingPanel label="Loading papers" />
          <StatePanel kind="empty" title="No papers yet">
            Upload a paper to begin.
          </StatePanel>
          <StatePanel
            kind="error"
            title="The upload failed"
            action={<Button>Try again</Button>}
          >
            Check your connection.
          </StatePanel>
          <StatePanel kind="success" title="Paper saved" />
        </div>
        <Button asChild variant="glass" className="self-start">
          <Link href="/styleguide/crash" prefetch={false}>
            Open the error page
          </Link>
        </Button>
      </Block>

      <BottomNav
        label="Example navigation"
        items={[
          { href: "#home", label: "Home", Icon: Home },
          { href: "#topics", label: "Topics", Icon: Star },
          { href: "#study", label: "Study", Icon: BookOpen },
          { href: "#profile", label: "Profile", Icon: User },
        ]}
      />
    </>
  );
}
