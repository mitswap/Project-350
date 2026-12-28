import { expect, test } from "@playwright/test";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  expectTouchTargets,
  useLightTheme,
  watchForProblems,
} from "../support/page-checks";

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

for (const theme of ["dark", "light"] as const) {
  for (const size of SIZES) {
    test(`styleguide at ${size.width} px, ${theme}`, async ({ page }) => {
      await page.setViewportSize(size);
      if (theme === "light") await useLightTheme(page);
      const problems = watchForProblems(page);
      await page.goto("/styleguide");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSidewaysScroll(page);
      await expectTouchTargets(page);
      await expectAccessible(page);
      await page.screenshot({
        path: `test-results/screenshots/styleguide-${theme}-${size.width}.png`,
        fullPage: true,
      });
      expect(problems).toEqual([]);
    });
  }
}

test("controls work from the keyboard", async ({ page }) => {
  await page.goto("/styleguide");
  const task = page.getByRole("checkbox", { name: "Revise graph traversal" });
  await task.focus();
  await page.keyboard.press("Space");
  await expect(task).toBeChecked();

  await page.getByRole("radio", { name: "5", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("img", { name: "5 out of 5 stars" }),
  ).toBeVisible();
});

test("a crash shows the error page without its details", async ({ page }) => {
  await page.goto("/styleguide/crash");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { name: "Something went wrong" }),
  ).toBeVisible();
  await expect(main.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(main).not.toContainText("Deliberate error");
  await page.screenshot({ path: "test-results/screenshots/error.png" });
});
