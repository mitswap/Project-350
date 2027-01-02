import { after } from "next/server";
import { getViewer } from "@/lib/auth/viewer";
import { adminClient } from "@/lib/supabase/admin";
import { serverClient } from "@/lib/supabase/server";
import { answerQuestion } from "@/lib/tutor/answer";
import {
  questionSchema,
  type TutorError,
  type TutorEvent,
} from "@/lib/tutor/protocol";

export const maxDuration = 180;

const refuse = (status: number, code: TutorError) =>
  Response.json({ type: "error", code } satisfies TutorEvent, { status });

/**
 * Streams the tutor's answer. vercel.json lets Vercel abort `request.signal` when the
 * student stops the answer, so that it does not use up the free limit.
 */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return refuse(401, "signed_out");
  if (viewer.profile?.role !== "student") return refuse(403, "not_found");
  const body = questionSchema.safeParse(
    await request.json().catch(() => undefined),
  );
  if (!body.success) return refuse(400, "unknown");

  const client = await serverClient();
  const { data: profile } = await client
    .from("profiles")
    .select("ai_notice_at")
    .eq("id", viewer.id)
    .single();
  if (!profile?.ai_notice_at) return refuse(403, "needs_notice");

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  const stopped = new AbortController();
  // The browser has closed the stream.
  writer.closed.catch(() => stopped.abort());
  const work = answerQuestion({
    client,
    admin: adminClient(),
    userId: viewer.id,
    request: body.data,
    signal: AbortSignal.any([request.signal, stopped.signal]),
    send: (event) => {
      writer
        .write(encoder.encode(`${JSON.stringify(event)}\n`))
        .catch(() => {});
    },
  }).finally(() => writer.close().catch(() => {}));
  // Saving goes on after a stopped answer.
  after(() => work);

  return new Response(readable, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
