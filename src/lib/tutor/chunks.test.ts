import { expect, it } from "vitest";
import { joinPages } from "@/lib/documents/files";
import { searchTerms, searchText, toChunks } from "./chunks";

it("keeps pages apart, also empty ones", () => {
  expect(toChunks("\n\fSecond page.\n\fThird page.", 3)).toEqual([
    { page: 2, content: "Second page." },
    { page: 3, content: "Third page." },
  ]);
});

it("an empty last page and a page break in the text move no page", () => {
  const text = joinPages(["First.", "Second\f page.", "  "]);
  expect(toChunks(text, 3).map(({ page }) => page)).toEqual([1, 2]);
});

it("never guesses a page", () => {
  const [pasted] = toChunks("Pasted text", null);
  expect(pasted).toEqual({ page: null, content: "Pasted text" });
  // Read before page breaks were kept.
  expect(toChunks("Two pages\n\nin one text", 2)[0]?.page).toBeNull();
  expect(toChunks("One page", 1)[0]?.page).toBe(1);
  expect(toChunks("  \n ", 1)).toEqual([]);
});

it("cuts long text after sentences and loses nothing", () => {
  const text = "সূত্রটি গুরুত্বপূর্ণ। A stack is last in, first out. ".repeat(60);
  const chunks = toChunks(text, 1).map(({ content }) => content);
  expect(chunks.length).toBeGreaterThan(2);
  for (const chunk of chunks) {
    expect(chunk.length).toBeLessThanOrEqual(900);
    expect(chunk).toMatch(/[.।]$/);
  }
  const plain = (all: string) => all.normalize("NFC").replace(/\s/g, "");
  expect(plain(chunks.join(""))).toBe(plain(text));

  const word = toChunks("x".repeat(2_000), 1);
  expect(word.map(({ content }) => content.length)).toEqual([900, 900, 200]);
});

it("searches for the beginnings of the words that matter", () => {
  expect(searchTerms("What is merge sorting?")).toEqual(["merg", "sort"]);
  expect(searchTerms("নিউটনের সূত্র ব্যাখ্যা কর")).toEqual(["নিউট", "সূত্"]);
  expect(searchTerms("𝐅𝐨𝐫𝐜𝐞")[0]?.isWellFormed()).toBe(true);
  expect(searchTerms("Explain it, please: ' | & !")).toEqual([]);
});

it("a short follow-up also searches for the question before it", () => {
  expect(searchText("Give me an example", "Explain heaps")).toContain("heaps");
  const full = "Compare quicksort, heapsort and radix sort";
  expect(searchText(full, "Explain heaps")).toBe(full);
});
