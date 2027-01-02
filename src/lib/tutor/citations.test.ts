import { expect, it } from "vitest";
import {
  asPlainText,
  citedNumbers,
  splitMarkers,
  withMath,
  type Message,
} from "./citations";

it("counts only sources that exist, and not in code", () => {
  expect(
    citedNumbers("A [S2]. B [S1, S3] and 【S2】. C [S9] [S0].", 3),
  ).toEqual([1, 2, 3]);
  expect(citedNumbers("`a[S1]`\n```\nx [S2]\n```\n[1] S3", 3)).toEqual([]);
});

it("splits text at its markers, and drops invented ones", () => {
  expect(splitMarkers("Fact [S1][S7]. More", [1])).toEqual([
    { text: "Fact" },
    { cite: 1 },
    { text: ". More" },
  ]);
});

it("accepts the LaTeX brackets of real models, but not in code", () => {
  expect(withMath(String.raw`Let \(x^2\) and \[ y \]`)).toBe(
    "Let $x^2$ and $$y$$",
  );
  expect(withMath("\\[\na = b\n\\]").trim()).toBe("$$\na = b\n$$");
  expect(withMath("$$ a $$").trim()).toBe("$$\na\n$$");
  expect(withMath(String.raw`\`\(x\)\``)).toBe(String.raw`\`\(x\)\``);
});

it("copies an answer with its sources", () => {
  const message: Message = {
    id: "1",
    role: "assistant",
    content: "Fact [S2]. Wrong [S5].",
    stopped: false,
    citations: [
      { n: 2, chunk: "c", document: "d", title: "Notes", page: 4, excerpt: "" },
    ],
  };
  expect(asPlainText(message)).toBe(
    "Fact [2]. Wrong.\n\nSources\n[2] Notes, page 4",
  );
});
