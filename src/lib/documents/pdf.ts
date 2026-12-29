import { extractText, getDocumentProxy } from "unpdf";
import { DocumentError } from "./errors";
import { MAX_PAGES } from "./files";

/**
 * False for scans, which have no text, and for text that only looks right on
 * paper. Old Bangla fonts (such as SutonnyMJ) store Bangla as Latin letters.
 * Other Bangla PDFs lose joined letters, or store vowel signs in the order in
 * which they are drawn, so that words begin with a sign that cannot begin a word.
 */
export function isReadable(pages: string[]): boolean {
  const lengths = pages.map((page) => page.replace(/\s/g, "").length);
  const blank = lengths.filter((length) => length < 20).length;
  if (blank > pages.length / 5) return false;

  const text = pages.join("").replace(/\s/g, "");
  const share = (pattern: RegExp) =>
    (text.match(pattern)?.length ?? 0) / text.length;
  if (share(/[\p{Co}\p{Cc}\p{Cn}\uFFFD]/gu) > 0.02) return false;
  if (share(/[†‡ˆ‰Š©ª«¨¯¶¤¦¢£¥]/g) > 0.02) return false;

  const words = pages.join(" ").match(/[\p{Script=Bengali}\p{M}]+/gu) ?? [];
  const broken = words.filter((word) => /^\p{M}/u.test(word)).length;
  return broken <= words.length * 0.02;
}

/**
 * Opens a PDF. `text` is null if the pages must be read as pictures instead.
 * unpdf takes over the bytes, so it gets a copy.
 */
export async function readPdf(
  bytes: Uint8Array,
): Promise<{ pageCount: number; text: string | null }> {
  let pdf;
  try {
    pdf = await getDocumentProxy(bytes.slice(), { verbosity: 0 });
  } catch (error) {
    const isPassword =
      error instanceof Error && error.name === "PasswordException";
    throw new DocumentError(isPassword ? "password" : "corrupt");
  }
  try {
    const pageCount = pdf.numPages;
    if (pageCount === 0) throw new DocumentError("empty");
    if (pageCount > MAX_PAGES) throw new DocumentError("too_many_pages");
    let pages: string[];
    try {
      ({ text: pages } = await extractText(pdf, { mergePages: false }));
    } catch {
      throw new DocumentError("corrupt");
    }
    const text = isReadable(pages) ? pages.join("\n\n").trim() : null;
    return { pageCount, text };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
