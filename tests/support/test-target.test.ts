import { describe, expect, it } from "vitest";
import { assertSafeTestTarget } from "./test-target";

describe("assertSafeTestTarget", () => {
  it("allows a local stack", () => {
    const url = "http://127.0.0.1:54321";
    expect(assertSafeTestTarget(url, undefined)).toBe(url);
  });

  it("allows only the named dev project", () => {
    const url = "https://devref.supabase.co";
    expect(assertSafeTestTarget(url, "devref")).toBe(url);
  });

  it.each([
    ["https://prodref.supabase.co", "devref"],
    ["https://prodref.supabase.co", undefined],
    ["https://prodref.supabase.co", ""],
    ["https://devref.supabase.co.evil.example", "devref"],
    ["https://localhost.evil.example", undefined],
  ])("refuses %s when the dev ref is %s", (url, ref) => {
    expect(() => assertSafeTestTarget(url, ref)).toThrow(/Refusing/);
  });

  it("explains a missing URL", () => {
    expect(() => assertSafeTestTarget(undefined, "devref")).toThrow(
      /\.env\.local/,
    );
  });
});
