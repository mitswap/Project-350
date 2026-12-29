import { describe, expect, it } from "vitest";
import { safeNextPath } from "./paths";

describe("safeNextPath", () => {
  it("keeps a path on this site", () => {
    expect(safeNextPath("/profile/password?a=1")).toBe("/profile/password?a=1");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "/x/..//evil.example",
    "javascript:alert(1)",
    "profile",
    "",
    undefined,
    ["/profile"],
  ])("refuses %j", (next) => {
    expect(safeNextPath(next)).toBe("/home");
  });
});
