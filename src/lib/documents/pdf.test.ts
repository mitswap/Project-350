import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isReadable, readPdf } from "./pdf";

const fixture = (name: string) =>
  new Uint8Array(readFileSync(`tests/fixtures/${name}`));

describe("readPdf", () => {
  it("takes the text from a text PDF", async () => {
    const { pageCount, text } = await readPdf(fixture("paper.pdf"));
    expect(pageCount).toBe(1);
    expect(text).toContain("Final Examination 2023");
    expect(text).toContain("(b) Convert the infix expression A + B * C");
  });

  it.each(["scan.pdf", "bangla-paper.pdf"])(
    "leaves %s to be read as pictures",
    async (name) => {
      expect(await readPdf(fixture(name))).toEqual({
        pageCount: 1,
        text: null,
      });
    },
  );

  it("names the problem of a protected or damaged file", async () => {
    await expect(readPdf(fixture("protected.pdf"))).rejects.toThrow("password");
    const damaged = new TextEncoder().encode("%PDF-1.4 and then nothing");
    await expect(readPdf(damaged)).rejects.toThrow("corrupt");
  });
});

describe("isReadable", () => {
  it.each([
    ["English", "Explain merge sort with an example."],
    ["Bangla", "নিউটনের গতির দ্বিতীয় সূত্রটি লেখ এবং ব্যাখ্যা কর।"],
    ["formulas", "Find x if 3x² + 5 = 17 and y ≤ 2π. Use ∑ and ∫."],
  ])("accepts %s", (_name, text) => {
    expect(isReadable([text.repeat(4)])).toBe(true);
  });

  it.each([
    ["an old Bangla font", "evsjv‡`k I we¯^cwiPq cÖ_g Aa¨vq †_‡K cÖkœ"],
    ["vowel signs in drawing order", "িনউটেনর গিতর সূত্রিট েলখ এবং েদখাও"],
    ["lost letters", "পদাথ\0িব\0ান বা\0ষ\0ক পরীক্ষা এবং আরও"],
    ["private symbols", "\uE001\uE002 some \uE003\uE004 text \uE005 here now"],
  ])("refuses %s", (_name, text) => {
    expect(isReadable([`${text} `.repeat(4)])).toBe(false);
  });

  it("refuses a file if even one page may be a picture", () => {
    const page = "A page with enough text to be read. ".repeat(5);
    expect(isReadable([page, page])).toBe(true);
    expect(isReadable([page, page, page, page, ""])).toBe(false);
    expect(isReadable([page, "Scanned with a free app"])).toBe(false);
    expect(isReadable([])).toBe(false);
  });
});
