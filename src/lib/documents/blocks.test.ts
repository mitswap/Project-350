import { describe, expect, it } from "vitest";
import {
  joinChapters,
  joinQuestions,
  joinWithAbove,
  newChapter,
  newQuestion,
  splitAtCursor,
  splitChapter,
  splitQuestion,
  toLines,
  toNumber,
} from "./blocks";

const question = (text: string, marks = "", number = "") => ({
  ...newQuestion(),
  text,
  marks,
  number,
});

describe("questions", () => {
  it("joins texts, and adds marks only if both are known", () => {
    const join = (a: string, b: string) =>
      joinQuestions(question("One", a, "1"), question("two", b, "2"));
    expect(join("2", "3")).toMatchObject({
      text: "One\ntwo",
      number: "1",
      marks: "5",
    });
    expect(join("", "3").marks).toBe("3");
    expect(join("2", "").marks).toBe("2");
    expect(join("", "").marks).toBe("");
  });

  it("splits at the cursor and does not invent marks for the second part", () => {
    const parts = splitAtCursor(
      [question("One. Two.", "5", "1")],
      0,
      4,
      splitQuestion,
    );
    expect(parts).toMatchObject([
      { text: "One.", marks: "5", number: "1" },
      { text: "Two.", marks: "", number: "" },
    ]);
  });

  it("does nothing without text on both sides, or without a block above", () => {
    const blocks = [question("One")];
    for (const cursor of [0, 3]) {
      expect(splitAtCursor(blocks, 0, cursor, splitQuestion)).toBeNull();
    }
    expect(joinWithAbove(blocks, 0, joinQuestions)).toBeNull();
  });
});

describe("chapters", () => {
  const chapter = (title: string, text: string) => ({
    ...newChapter(),
    title,
    text,
  });

  it("splits between topics, never inside one", () => {
    const blocks = [chapter("A", "one\ntwo\nthree")];
    for (const cursor of [4, 6, 7]) {
      expect(splitAtCursor(blocks, 0, cursor, splitChapter)).toMatchObject([
        { title: "A", text: "one" },
        { title: "", text: "two\nthree" },
      ]);
    }
    for (const cursor of [0, 2]) {
      expect(splitAtCursor(blocks, 0, cursor, splitChapter)).toBeNull();
    }
  });

  it("joins the topics under the first title", () => {
    const joined = joinWithAbove(
      [chapter("A", "one"), chapter("B", "two")],
      1,
      joinChapters,
    );
    expect(joined).toMatchObject([{ title: "A", text: "one\ntwo" }]);
  });
});

it("reads numbers in both scripts", () => {
  expect(toNumber(" ")).toBeNull();
  expect(toNumber("২০২৪")).toBe(2024);
  expect(toNumber("2.5")).toBe(2.5);
  expect(toNumber("ten")).toBeNaN();
});

it("reads one topic from each line", () => {
  expect(toLines(" one \r\n\n two")).toEqual(["one", "two"]);
});
