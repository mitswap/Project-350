import sharp from "sharp";
import { getDocumentProxy, renderPageAsImage } from "unpdf";
import { DocumentError } from "./errors";
import type { FileType } from "./files";

/** Large enough for small print, small enough for the free limit per minute. */
const LONGEST_SIDE = 1600;
const QUALITY = 80;

/** Turns a photo upright and makes it smaller. Its hidden details are dropped. */
async function toJpeg(picture: Uint8Array) {
  try {
    return new Uint8Array(
      await sharp(picture)
        .rotate()
        .resize({
          width: LONGEST_SIDE,
          height: LONGEST_SIDE,
          fit: "inside",
          withoutEnlargement: true,
        })
        .flatten({ background: "white" })
        .jpeg({ quality: QUALITY })
        .toBuffer(),
    );
  } catch {
    throw new DocumentError("corrupt");
  }
}

/** One JPEG for each page, because the AI models read pictures, not PDFs. */
export async function toPictures(
  bytes: Uint8Array,
  type: FileType,
  pageCount: number,
): Promise<Uint8Array[]> {
  if (type !== "application/pdf") return [await toJpeg(bytes)];
  const pdf = await getDocumentProxy(bytes.slice(), {
    verbosity: 0,
    maxImageSize: 50_000_000,
  });
  try {
    const pictures: Uint8Array[] = [];
    for (let page = 1; page <= pageCount; page++) {
      const picture = await renderPageAsImage(pdf, page, {
        canvasImport: () => import("@napi-rs/canvas"),
        height: LONGEST_SIDE,
      });
      pictures.push(await toJpeg(picture));
    }
    return pictures;
  } catch (error) {
    if (error instanceof DocumentError) throw error;
    console.error("Drawing a PDF page failed:", error);
    throw new DocumentError("corrupt");
  } finally {
    await pdf.loadingTask.destroy();
  }
}
