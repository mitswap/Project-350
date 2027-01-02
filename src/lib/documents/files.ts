/** File rules, used in the browser before uploading and again on the server. */
export const MAX_FILE_BYTES = 10_485_760;
export const MAX_STORED_BYTES = 52_428_800;
export const MAX_PAGES = 40;
/** Each page without readable text needs an AI request of its own. */
export const MAX_SCANNED_PAGES = 5;
/** Longer text would not fit in one AI answer. */
export const MAX_TEXT = 60_000;
/** Between the pages of an extracted text (form feed), for citing the right page. */
export const PAGE_BREAK = "\f";

/** Empty pages stay, so that the pages after them keep their number. */
export const joinPages = (pages: string[]) =>
  pages
    .map((page) => page.replaceAll(PAGE_BREAK, "\n").trim())
    .join(`\n${PAGE_BREAK}`);

export const FILE_TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
export type FileType = keyof typeof FILE_TYPES;

/** Reads the first bytes. A file's name and claimed type can say anything. */
export function detectFileType(bytes: Uint8Array): FileType | null {
  const at = (offset: number, text: string) =>
    [...text].every((char, i) => bytes[offset + i] === char.charCodeAt(0));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes[0] === 0x89 && at(1, "PNG\r\n\x1a\n")) return "image/png";
  if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
  // PDF readers accept some other bytes before the header.
  for (let i = 0; i < Math.min(1024, bytes.length); i++) {
    if (at(i, "%PDF-")) return "application/pdf";
  }
  return null;
}

/** The problem with a file that can be seen without opening it, or null. */
export function checkFile(size: number, type: FileType | null) {
  if (size === 0) return "empty" as const;
  if (size > MAX_FILE_BYTES) return "too_large" as const;
  if (!type) return "wrong_type" as const;
  return null;
}

export async function sha256Hex(bytes: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export const formatMegabytes = (bytes: number) =>
  `${(bytes / 1_048_576).toFixed(1)} MB`;
