"use client";

import { Camera, FileUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Disclosure } from "@/components/ui/disclosure";
import { TextAreaField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  addByHand,
  addPastedText,
  type AddResult,
  type AddTarget,
} from "@/lib/documents/actions";
import { FILE_TYPES } from "@/lib/documents/files";
import { uploadFile } from "@/lib/documents/upload";
import { cn } from "@/lib/utils";

const ACCEPT = Object.keys(FILE_TYPES).join(",");
const MAX_AT_ONCE = 20;
const FAILED = "That did not work. Check your connection and try again.";

type Upload = {
  id: string;
  name: string;
  progress: number;
  documentId?: string;
  error?: string;
  duplicateOf?: string;
};

const WORDS = {
  paper: {
    add: "Add question papers",
    choose: "Choose files",
    files: "Paper files",
    photo: "Photo of a paper",
    hint: "Each file counts as one exam, so put all pages of an exam in one PDF.",
    paste: "Paste or type a paper",
    text: "Text of the paper",
  },
  syllabus: {
    add: "Add your syllabus",
    choose: "Choose a file",
    files: "Syllabus file",
    photo: "Photo of the syllabus",
    hint: "",
    paste: "Paste or type a syllabus",
    text: "Text of the syllabus",
  },
  material: {
    add: "Add your notes",
    choose: "Choose notes",
    files: "Note files",
    photo: "Photo of your notes",
    hint: "For example lecture notes or a chapter, up to 40 pages in each file (5 if they are scanned).",
    paste: "Paste or type notes",
    text: "Text of the notes",
  },
};

const documentPath = (id: string) => `/student/documents/${id}`;

function Problem({
  error,
  duplicateOf,
}: {
  error: string;
  duplicateOf?: string;
}) {
  return (
    <Message kind="error">
      {error}{" "}
      {duplicateOf && (
        <Link
          href={documentPath(duplicateOf)}
          className="inline-flex min-h-11 items-center underline"
        >
          Open it
        </Link>
      )}
    </Message>
  );
}

export function AddDocument({ subjectId, kind }: AddTarget) {
  const router = useRouter();
  const target = { subjectId, kind };
  const words = WORDS[kind];
  const isMany = kind !== "syllabus";
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [leftOut, setLeftOut] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const hintId = useId();

  async function add(list: FileList | null) {
    const all = [...(list ?? [])];
    const limit = isMany ? MAX_AT_ONCE : 1;
    if (all.length === 0) return;
    if (isUploading) {
      setLeftOut("Wait until these uploads are finished, then add more.");
      return;
    }
    setLeftOut(
      all.length > limit
        ? `Only the first ${limit === 1 ? "file was" : `${limit} files were`} added.`
        : "",
    );
    const chosen = all.slice(0, limit);
    const queue = chosen.map((file) => ({
      file,
      id: crypto.randomUUID(),
    }));
    setUploads(
      queue.map(({ file, id }) => ({ id, name: file.name, progress: 0 })),
    );
    setIsUploading(true);
    const change = (id: string, changes: Partial<Upload>) =>
      setUploads((all) =>
        all.map((one) => (one.id === id ? { ...one, ...changes } : one)),
      );
    const added: string[] = [];
    // One after another: phones have little memory, and AI has a limit per minute.
    for (const { file, id } of queue) {
      try {
        const result = await uploadFile(file, target, (progress) =>
          change(id, { progress }),
        );
        change(id, "error" in result ? result : { ...result, progress: 1 });
        if ("documentId" in result) added.push(result.documentId);
      } catch {
        change(id, { error: FAILED });
      }
    }
    setIsUploading(false);
    const [only] = added;
    if (only && queue.length === 1) router.push(documentPath(only));
    else router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <Card
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          void add(event.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-4 border-2 border-dashed border-control text-center",
          isDragging && "border-primary",
        )}
      >
        <p className="font-semibold">{words.add}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            disabled={isUploading}
            aria-describedby={hintId}
            onClick={() => files.current?.click()}
          >
            <FileUp aria-hidden />
            {words.choose}
          </Button>
          <Button
            variant="glass"
            disabled={isUploading}
            className="pointer-fine:hidden"
            onClick={() => camera.current?.click()}
          >
            <Camera aria-hidden />
            Take a photo
          </Button>
        </div>
        <input
          ref={files}
          type="file"
          hidden
          accept={ACCEPT}
          multiple={isMany}
          aria-label={words.files}
          onChange={(event) => {
            void add(event.target.files);
            event.target.value = "";
          }}
        />
        <input
          ref={camera}
          type="file"
          hidden
          accept="image/*"
          capture="environment"
          aria-label={words.photo}
          onChange={(event) => {
            void add(event.target.files);
            event.target.value = "";
          }}
        />
        <p id={hintId} className="text-sm text-muted">
          {isMany
            ? `Drop files here, or choose them. ${words.hint}`
            : "Drop a file here, or choose one."}{" "}
          PDF, JPG, PNG or WebP, up to 10 MB.
        </p>
      </Card>

      {leftOut && <Message kind="error">{leftOut}</Message>}

      {uploads.length > 0 && (
        <ul aria-live="polite" className="flex flex-col gap-3">
          {uploads.map(
            ({ id, name, progress, documentId, error, duplicateOf }) => (
              <li key={id} className="flex flex-col gap-2">
                <span className="font-medium">{name}</span>
                {error ? (
                  <Problem error={error} duplicateOf={duplicateOf} />
                ) : documentId ? (
                  <span>
                    Uploaded.{" "}
                    <Link
                      href={documentPath(documentId)}
                      className="inline-flex min-h-11 items-center underline"
                    >
                      See its progress
                    </Link>
                  </span>
                ) : (
                  <ProgressBar value={progress} label={`Uploading ${name}`} />
                )}
              </li>
            ),
          )}
        </ul>
      )}

      <TextForm target={target} />
    </div>
  );
}

function TextForm({ target }: { target: AddTarget }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<{
    error: string;
    duplicateOf?: string;
  }>();
  const words = WORDS[target.kind];

  const run = (action: () => Promise<AddResult>) =>
    startTransition(async () => {
      try {
        const result = await action();
        if ("error" in result) setProblem(result);
        else router.push(documentPath(result.documentId));
      } catch {
        setProblem({ error: FAILED });
      }
    });

  return (
    <Disclosure summary={<span className="font-semibold">{words.paste}</span>}>
      <div className="flex flex-col gap-4">
        <TextAreaField
          label={words.text}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {problem && !isPending && <Problem {...problem} />}
        <div className="flex flex-wrap gap-3">
          <Button
            disabled={isPending}
            onClick={() => run(() => addPastedText({ to: target, text }))}
          >
            {isPending ? "Adding…" : "Use this text"}
          </Button>
          {target.kind !== "material" && (
            <Button
              variant="glass"
              disabled={isPending}
              onClick={() => run(() => addByHand(target))}
            >
              Type it step by step
            </Button>
          )}
        </div>
      </div>
    </Disclosure>
  );
}

/** Uses no AI, so it works before the notice about AI is accepted. */
export function TypeByHand(target: AddTarget) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col items-start gap-3">
      <Button
        variant="glass"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            try {
              const result = await addByHand(target);
              if ("error" in result) setError(result.error);
              else router.push(documentPath(result.documentId));
            } catch {
              setError(FAILED);
            }
          })
        }
      >
        {isPending ? "Opening…" : "Or type it by hand, without AI"}
      </Button>
      {error && !isPending && <Message kind="error">{error}</Message>}
    </div>
  );
}
