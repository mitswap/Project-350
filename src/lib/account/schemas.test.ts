import { describe, expect, it } from "vitest";
import { onboardingSchema, readForm } from "./schemas";

const form = (change: Record<string, string | null> = {}) => {
  const data = new FormData();
  const values: Record<string, string | null> = {
    role: "student",
    name: "  রহিমা  ",
    language: "bn",
    timezone: "Asia/Dhaka",
    adult: "yes",
    ...change,
  };
  for (const [name, value] of Object.entries(values)) {
    if (value !== null) data.set(name, value);
  }
  return data;
};

describe("onboarding form", () => {
  it("accepts a complete form and trims the name", () => {
    expect(readForm(onboardingSchema, form())).toMatchObject({
      data: { name: "রহিমা", role: "student" },
    });
  });

  it("uses UTC when the device reports an unknown timezone", () => {
    expect(
      readForm(onboardingSchema, form({ timezone: "Etc/Unknown" })),
    ).toMatchObject({ data: { timezone: "UTC" } });
  });

  it.each([
    ["adult", null],
    ["adult", "no"],
    ["role", null],
    ["role", "admin"],
    ["name", "   "],
    ["name", "x".repeat(81)],
    ["language", "fr"],
  ])("marks %s when it is %j", (field, value) => {
    const result = readForm(onboardingSchema, form({ [field]: value }));
    expect("state" in result && Object.keys(result.state.fields ?? {})).toEqual(
      [field],
    );
  });
});
