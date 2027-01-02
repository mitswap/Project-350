import { USER_DAILY } from "@/lib/ai/limits";
import type { AddTarget } from "@/lib/documents/actions";
import { formatMegabytes, MAX_STORED_BYTES } from "@/lib/documents/files";
import type { getUploadState } from "@/lib/documents/queries";
import { AddDocument, TypeByHand } from "./add-document";
import { AiNotice } from "./ai-notice";

export type UploadState = Awaited<ReturnType<typeof getUploadState>>;

export function UploadLimits({ readingsLeft, storedBytes }: UploadState) {
  return (
    <p className="text-sm text-muted">
      AI readings left today: {readingsLeft} of {USER_DAILY.reading} (a scan or
      photo needs one for each page, and one more). Storage used:{" "}
      {formatMegabytes(storedBytes)} of {formatMegabytes(MAX_STORED_BYTES)}.
    </p>
  );
}

/** The upload form, or first the notice about AI. */
export function AddSection({
  state,
  ...target
}: AddTarget & { state: UploadState }) {
  return state.hasAcceptedNotice ? (
    <AddDocument {...target} />
  ) : (
    <>
      <AiNotice />
      {target.kind !== "material" && <TypeByHand {...target} />}
    </>
  );
}
