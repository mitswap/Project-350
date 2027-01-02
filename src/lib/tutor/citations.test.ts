import { expect, it } from "vitest";
import {
  asPlainText,
  citedSources,
  splitMarkers,
  withMath,
  type Message,
} from "./citations";

const three = [{ n: 1 }, { n: 2 }, { n: 3 }];
const cited = (answer: string) => citedSources(answer, three).map(({ n }) => n);

it("counts only sources that exist, and not in code or math", () => {
  expect(cited("A [S2]. B [S1, S3] and 【S2】. C [S9] [S0].")).toEqual([
    1, 2, 3,
  ]);
  expect(cited("`a[S1]`\n```\nx [S2]\n```\n[1] S3")).toEqual([]);
});

it("leaves names in round brackets alone", () => {
  const text = "From A (S0) to B (S1, S2), so $f([S1])$ and \\([S2]\\).";
  expect(cited(text)).toEqual([]);
  expect(splitMarkers("State (S1).", [1])).toEqual([{ text: "State (S1)." }]);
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
