import { expect, it } from "vitest";

// Phase 0 exit check: proves that a failing test turns CI red. Reverted next.
it("fails on purpose", () => {
  expect("CI").toBe("red");
});
