"use client";

import { Check, Copy, RotateCcw, Send, Square } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip, Chips } from "@/components/ui/chips";
import { TextAreaField } from "@/components/ui/field";
import { StatePanel } from "@/components/ui/state-panel";
import { USER_DAILY } from "@/lib/ai/limits";
import type { TutorMode } from "@/lib/ai/tutor";
import {
  asPlainText,
  citedSources,
  sourceLabel,
  type Message,
  type Source,
} from "@/lib/tutor/citations";
import {
  MAX_QUESTION,
  readEvents,
  type Question,
  type TutorError,
} from "@/lib/tutor/protocol";
import { AnswerText } from "./answer-text";

const MODES: Record<
  TutorMode,
  { label: string; prompt: (topic: string) => string }
> = {
  explain: {
    label: "Explain simply",
    prompt: (topic) => `Explain this topic: ${topic}`,
  },
  exam: {
    label: "Exam-style answer",
    prompt: (topic) => `Write an exam answer about this topic: ${topic}`,
  },
  quiz: {
    label: "Quiz me",
    prompt: (topic) => `Quiz me on this topic: ${topic}`,
  },
  hint: {
    label: "Hint only",
    prompt: (topic) =>
      `Give me a hint to get started with this topic: ${topic}`,
  },
};

const PROBLEMS: Record<
  TutorError | "offline",
  { title: string; help: string; canRetry: boolean }
> = {
  ai_busy: {
    title: "AI is busy",
    help: "The free AI answers only a few questions a minute. Your question is saved: try again in a minute.",
    canRetry: true,
  },
  ai_user_quota: {
    title: "You have used today's tutor requests",
    help: "Your question is saved. Try again tomorrow.",
    canRetry: false,
  },
  ai_app_quota: {
    title: "EasyPrep has used today's free AI",
    help: "Your question is saved. Try again tomorrow.",
    canRetry: false,
  },
  ai_invalid: {
    title: "AI gave no usable answer",
    help: "Try again, or ask in other words.",
    canRetry: true,
  },
  ai_too_large: {
    title: "This is too long for the free AI",
    help: "Ask a shorter question, or start a new chat.",
    canRetry: false,
  },
  signed_out: {
    title: "You are logged out",
    help: "Log in again. Copy your question first if you want to keep it.",
    canRetry: false,
  },
  needs_notice: {
    title: "Accept the notice about AI first",
    help: "Reload this page to read it.",
    canRetry: false,
  },
  not_found: {
    title: "This chat is gone",
    help: "It was deleted, perhaps in another tab. Start a new chat.",
    canRetry: false,
  },
  unknown: {
    title: "Something went wrong",
    help: "Try again.",
    canRetry: true,
  },
  offline: {
    title: "The connection was lost",
    help: "Check your connection, then try again.",
    canRetry: true,
  },
};

const newMessage = (
  role: Message["role"],
  content: string,
  rest: Partial<Message> = {},
): Message => ({
  id: crypto.randomUUID(),
  role,
  content,
  stopped: false,
  citations: [],
  ...rest,
});

export function Chat({
  threadId,
  subjectId,
  initialMessages,
  topics,
  initialLeft,
}: {
  threadId: string;
  subjectId: string | null;
  initialMessages: Message[];
  /** Titles of the student's 5-star topics. */
  topics: string[];
  initialLeft: number;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [mode, setMode] = useState<TutorMode>("explain");
  const [draft, setDraft] = useState("");
  const [left, setLeft] = useState(initialLeft);
  const [problem, setProblem] = useState<TutorError | "offline">();
  /** The answer so far. Null while nothing is being answered. */
  const [streaming, setStreaming] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const running = useRef<AbortController>(null);
  const router = useRouter();
  /** Sources of the answer that is arriving. */
  const [known, setKnown] = useState<number[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const isBusy = streaming !== null;
  const last = messages.at(-1);
  const lastQuestion = messages.findLast(({ role }) => role === "user");
  const askAgain = () => {
    if (lastQuestion) void ask(lastQuestion);
  };

  // Leaving the page stops the answer.
  useEffect(() => () => running.current?.abort(), []);

  const follow = useEffectEvent(() => {
    // Only if the student is reading the end, and has not scrolled up.
    const below =
      document.documentElement.scrollHeight -
      window.scrollY -
      window.innerHeight;
    if (below < 240) end.current?.scrollIntoView({ block: "end" });
  });
  useEffect(() => {
    if (streaming) follow();
  }, [streaming]);

  /** With a message: answers that question again, even if it was never saved. */
  async function ask(asked: string | Message) {
    if (running.current) return;
    const isNew = typeof asked === "string";
    const question = isNew ? newMessage("user", asked) : asked;
    const stop = new AbortController();
    running.current = stop;
    setProblem(undefined);
    setAnnouncement("The tutor is answering.");
    setStreaming("");
    // A new answer replaces the last one, which comes back if there is none.
    const replaced = !isNew && last?.role === "assistant" ? last : undefined;
    if (replaced) {
      setMessages((all) => all.slice(0, -1));
    }
    const restore = () => {
      if (replaced) setMessages((all) => [...all, replaced]);
    };
    if (isNew) {
      setMessages((all) => [...all, question]);
      setDraft("");
      requestAnimationFrame(() =>
        end.current?.scrollIntoView({ block: "end" }),
      );
    }

    let text = "";
    let sources: Source[] = [];
    let isFinished = false;
    const fail = (code: TutorError | "offline") => {
      isFinished = true;
      restore();
      setProblem(code);
      setAnnouncement("");
    };
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId,
          subjectId,
          mode,
          questionId: question.id,
          question: question.content,
        } satisfies Question),
        signal: stop.signal,
      });
      if (!response.body) throw new Error("No body");
      await readEvents(response.body, (event) => {
        if (event.type === "sources") {
          sources = event.sources;
          setKnown(sources.map(({ n }) => n));
          return;
        }
        if (event.type === "text") {
          text += event.text;
          setStreaming(text);
          return;
        }
        if (event.left !== undefined) setLeft(event.left);
        if (event.type === "error") return fail(event.code);
        isFinished = true;
        setMessages((all) => [...all, event.message]);
        setAnnouncement("The answer is ready.");
      });
      if (!isFinished) fail("offline");
    } catch {
      if (stop.signal.aborted) {
        // The server saves the same part.
        if (text.trim()) {
          setMessages((all) => [
            ...all,
            newMessage("assistant", text, {
              stopped: true,
              citations: citedSources(text, sources),
            }),
          ]);
        } else {
          restore();
        }
        setLeft((count) => Math.max(0, count - 1));
        setAnnouncement("Stopped.");
      } else {
        fail("offline");
      }
    } finally {
      running.current = null;
      setStreaming(null);
      // The page then shows the title of a new chat, and the button to delete it.
      if (messages.length === 0) router.refresh();
    }
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const question = draft.trim();
    if (question && !isBusy) void ask(question);
  }

  // Closed or failed before the answer came.
  const isUnanswered = !isBusy && !problem && last?.role === "user";

  return (
    <>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {messages.length === 0 && !isBusy && (
        <Starters topics={topics} mode={mode} onAsk={ask} />
      )}

      {messages.length > 0 && (
        <ol aria-label="Messages" className="flex flex-col gap-4">
          {messages.map((message) => (
            <li key={message.id} className="flex flex-col">
              {message.role === "user" ? (
                <Asked text={message.content} />
              ) : (
                <Answer
                  message={message}
                  onRetry={message === last && !isBusy ? askAgain : undefined}
                />
              )}
            </li>
          ))}
        </ol>
      )}

      {isBusy && (
        <Card solid aria-busy className="p-5">
          {streaming ? (
            <AnswerText text={streaming} known={known} />
          ) : (
            <p className="skeleton text-muted">Looking in your material…</p>
          )}
        </Card>
      )}

      {problem && (
        <StatePanel
          kind="error"
          title={PROBLEMS[problem].title}
          action={
            PROBLEMS[problem].canRetry && (
              <Button onClick={askAgain}>
                <RotateCcw aria-hidden /> Try again
              </Button>
            )
          }
        >
          <p>{PROBLEMS[problem].help}</p>
        </StatePanel>
      )}
      {isUnanswered && (
        <StatePanel
          kind="empty"
          title="This question has no answer yet"
          action={
            <Button onClick={askAgain}>
              <RotateCcw aria-hidden /> Answer it now
            </Button>
          }
        />
      )}

      <form onSubmit={submit}>
        <Card solid className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-2">
            <p id="tutor-mode" className="font-medium">
              Kind of answer
            </p>
            <Chips
              type="single"
              aria-labelledby="tutor-mode"
              value={mode}
              onValueChange={(next: string) => {
                // Empty when the chosen one is clicked again.
                if (next) setMode(next as TutorMode);
              }}
            >
              {Object.entries(MODES).map(([key, { label }]) => (
                <Chip key={key} value={key}>
                  {label}
                </Chip>
              ))}
            </Chips>
          </div>
          <TextAreaField
            label="Your question"
            value={draft}
            maxLength={MAX_QUESTION}
            rows={2}
            hint="In English or Bangla. Your messages and matching parts of your files go to free AI services, so leave out names and other private details."
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends where there is a real keyboard. While a Bangla keyboard
              // is composing a letter, Enter belongs to the keyboard.
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing &&
                window.matchMedia("(pointer: fine)").matches
              ) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              Requests left today: {left} of {USER_DAILY.tutor}. AI makes
              mistakes: check the sources.
            </p>
            {/* Two keys, so that a double click on Send does not press Stop. */}
            {isBusy ? (
              <Button
                key="stop"
                variant="glass"
                onClick={() => running.current?.abort()}
              >
                <Square aria-hidden /> Stop
              </Button>
            ) : (
              <Button key="send" type="submit" disabled={!draft.trim()}>
                <Send aria-hidden /> Send
              </Button>
            )}
          </div>
        </Card>
      </form>
      <div ref={end} className="scroll-mb-24" />
    </>
  );
}

const Asked = ({ text }: { text: string }) => (
  <div className="glass max-w-[85%] self-end rounded-card px-5 py-3">
    <span className="sr-only">You asked: </span>
    <p className="whitespace-pre-line wrap-anywhere">{text}</p>
  </div>
);

function Starters({
  topics,
  mode,
  onAsk,
}: {
  topics: string[];
  mode: TutorMode;
  onAsk: (question: string) => void;
}) {
  return (
    <Card solid className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">What do you want to study?</h2>
      <p className="text-muted">
        The tutor looks in your papers, syllabus and notes first, and names the
        file and page it used. Anything else is marked as general knowledge.
      </p>
      {topics.length > 0 && (
        <>
          <p className="font-medium">Your 5-star topics:</p>
          <ul className="flex flex-wrap gap-2">
            {topics.map((topic) => (
              <li key={topic}>
                <Button
                  variant="glass"
                  onClick={() => onAsk(MODES[mode].prompt(topic))}
                >
                  {MODES[mode].label}: {topic}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

function Answer({
  message,
  onRetry,
}: {
  message: Message;
  onRetry?: () => void;
}) {
  const { citations, stopped, content } = message;
  return (
    <Card solid className="flex flex-col gap-4 p-5">
      <span className="sr-only">The tutor answered: </span>
      <AnswerText text={content} known={citations.map(({ n }) => n)} />
      {stopped && <Badge className="self-start">You stopped this answer</Badge>}
      {citations.length > 0 ? (
        <Sources citations={citations} />
      ) : (
        !stopped && (
          <Badge tone="accent" className="self-start">
            General knowledge: no source from your material
          </Badge>
        )
      )}
      <div className="flex flex-wrap gap-2">
        <CopyButton message={message} />
        {onRetry && (
          <Button variant="ghost" onClick={onRetry}>
            <RotateCcw aria-hidden /> New answer
          </Button>
        )}
      </div>
    </Card>
  );
}

const Sources = ({ citations }: Pick<Message, "citations">) => (
  <section aria-label="Sources" className="border-t border-line pt-3">
    <p className="font-semibold">Sources</p>
    <ul className="flex flex-col">
      {citations.map(({ n, document, excerpt, ...source }) => (
        <li key={n}>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 wrap-anywhere">
              <span className="font-semibold text-primary">[{n}]</span>
              <span className="min-w-0 underline">{sourceLabel(source)}</span>
            </summary>
            {excerpt === null ? (
              <p className="pb-3 text-muted">This file was deleted.</p>
            ) : (
              <div className="settle flex flex-col items-start pb-3">
                <blockquote className="border-l-2 border-control pl-4 whitespace-pre-line text-muted">
                  {excerpt}
                </blockquote>
                {document && (
                  <Button asChild variant="ghost" className="-ml-2">
                    <Link href={`/student/documents/${document}`}>
                      Open the document
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </details>
        </li>
      ))}
    </ul>
  </section>
);

function CopyButton({ message }: { message: Message }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 3_000);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <Button
      variant="ghost"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(asPlainText(message));
          setState("copied");
        } catch {
          setState("failed");
        }
      }}
    >
      {state === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span aria-live="polite">
        {state === "copied"
          ? "Copied"
          : state === "failed"
            ? "Copying is blocked"
            : "Copy"}
      </span>
    </Button>
  );
}
