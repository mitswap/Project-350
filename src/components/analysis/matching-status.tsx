"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AiNotice } from "@/components/documents/ai-notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Message } from "@/components/ui/message";
import { ProgressBar } from "@/components/ui/progress-bar";
import { StatePanel } from "@/components/ui/state-panel";
import { resumeMatching, retryMatching } from "@/lib/analysis/actions";
import { USER_DAILY } from "@/lib/ai/limits";
import { plural } from "@/lib/utils";

const POLL_MS = 2_500;

const PROBLEMS: Record<string, { title: string; help: string }> = {
  ai_busy: { title: "AI is busy", help: "Try again in a few minutes" },
  ai_user_quota: {
    title: "You have used today's AI matching",
    help: "Try again tomorrow",
  },
  ai_app_quota: {
    title: "EasyPrep has used today's free AI",
    help: "Try again tomorrow",
  },
  ai_too_large: {
    title: "This syllabus is too long for the free AI",
    help: "Use a shorter syllabus",
  },
  ai_invalid: {
    title: "AI gave no usable answer",
    help: "Try again",
  },
};
const UNKNOWN = { title: "Matching stopped", help: "Try again" };

type Props = {
  subjectId: string;
  pending: number;
  total: number;
  isRunning: boolean;
  problem: string | null;
  hasAcceptedNotice: boolean;
  waitingPapers: number;
  callsLeft: number;
};

/** Why some questions are not rated yet. Rendered only while there are some. */
export function MatchingStatus(props: Props) {
  const waiting = `${plural(props.pending, "question")} not matched yet and not counted.${
    props.waitingPapers > 0
      ? ` ${plural(props.waitingPapers, "paper")} of which nothing is matched yet will change the ratings later.`
      : " The ratings can still change."
  }`;
  if (props.isRunning) return <Running {...props} />;
  if (props.problem) {
    const { title, help } = PROBLEMS[props.problem] ?? UNKNOWN;
    return (
      <StatePanel
        kind="error"
        title={title}
        action={
          props.problem !== "ai_too_large" && (
            <Retry subjectId={props.subjectId} />
          )
        }
      >
        <p>
          {waiting} {help}, or choose their topics yourself below.
        </p>
        <CallsLeft {...props} />
      </StatePanel>
    );
  }
  if (!props.hasAcceptedNotice) {
    return (
      <>
        <h2 className="text-2xl font-semibold">Match your questions</h2>
        <p>
          {waiting} AI can suggest a topic for each, or you can choose them
          yourself below.
        </p>
        <AiNotice />
      </>
    );
  }
  return <Running {...props} />;
}

const CallsLeft = ({ callsLeft }: Props) => (
  <p className="text-sm">
    AI matching left today: {callsLeft} of {USER_DAILY.matching} requests, each
    for up to 25 questions.
  </p>
);

function Running(props: Props) {
  const { subjectId, pending, total, isRunning } = props;
  const router = useRouter();
  useEffect(() => {
    // Safe to repeat: only one worker can claim a subject.
    const resume = () => {
      if (!isRunning) resumeMatching(subjectId).catch(() => {});
    };
    resume();
    const timer = setInterval(() => {
      resume();
      router.refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [router, subjectId, isRunning]);

  const done = total - pending;
  const label = `${done} of ${plural(total, "question")} matched`;
  return (
    <Card solid className="flex flex-col gap-3">
      <p role="status" className="text-xl font-semibold">
        Matching questions to topics…
      </p>
      <ProgressBar value={done / total} label={label} />
      <p>{label}</p>
      <p className="text-muted">
        The stars below change while this runs. You can close this page: the
        work goes on.
      </p>
      <CallsLeft {...props} />
    </Card>
  );
}

function Retry({ subjectId }: { subjectId: string }) {
  const [isPending, startTransition] = useTransition();
  const [hasFailed, setHasFailed] = useState(false);
  return (
    <>
      <Button
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            try {
              await retryMatching(subjectId);
              setHasFailed(false);
            } catch {
              setHasFailed(true);
            }
          })
        }
      >
        {isPending ? "Starting…" : "Try again"}
      </Button>
      {hasFailed && (
        <Message kind="error">That did not work. Please try again.</Message>
      )}
    </>
  );
}
