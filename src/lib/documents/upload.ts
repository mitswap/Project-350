import { browserClient } from "@/lib/supabase/browser";
import { prepareUpload, registerUpload, type AddTarget } from "./actions";
import { PROBLEMS } from "./errors";
import { checkFile, detectFileType, sha256Hex } from "./files";

export type UploadOutcome =
  { documentId: string } | { error: string; duplicateOf?: string };

/**
 * Checks a file, sends it straight to Storage and registers it. Runs in the
 * browser, because a Vercel function cannot receive more than 4.5 MB.
 */
export async function uploadFile(
  file: File,
  to: AddTarget,
  onProgress: (share: number) => void,
): Promise<UploadOutcome> {
  // The size first, so that a huge file is never read into memory.
  const tooBig = checkFile(file.size, "application/pdf");
  if (tooBig) return refuse(tooBig);
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return { error: "This file could not be read. Choose it again." };
  }
  const type = detectFileType(bytes);
  if (!type) return refuse("wrong_type");

  const info = {
    to,
    type,
    size: bytes.length,
    sha256: await sha256Hex(bytes),
  };
  const prepared = await prepareUpload(info);
  if ("error" in prepared) return prepared;
  if (!(await send(prepared.path, bytes, type, onProgress))) {
    return {
      error: "The upload was interrupted. Check your connection and try again.",
    };
  }
  return registerUpload({
    ...info,
    path: prepared.path,
    fileName: file.name,
  });
}

const refuse = (code: keyof typeof PROBLEMS) => ({
  error: `${PROBLEMS[code].title}. ${PROBLEMS[code].help}`,
});

/** The Supabase client cannot report progress, so this makes its request. */
async function send(
  path: string,
  bytes: Uint8Array<ArrayBuffer>,
  type: string,
  onProgress: (share: number) => void,
): Promise<boolean> {
  const { data } = await browserClient().auth.getSession();
  if (!data.session) return false;
  const token = data.session.access_token;
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open(
      "POST",
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/documents/${path}`,
    );
    request.setRequestHeader("Authorization", `Bearer ${token}`);
    request.setRequestHeader(
      "apikey",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    );
    request.setRequestHeader("Content-Type", type);
    request.setRequestHeader("x-upsert", "false");
    request.upload.onprogress = ({ loaded, total }) =>
      onProgress(total ? loaded / total : 0);
    request.onload = () => resolve(request.status === 200);
    request.onerror = () => resolve(false);
    request.onabort = () => resolve(false);
    request.send(bytes);
  });
}
