import { test, type Page } from "@playwright/test";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  expectTouchTargets,
} from "./page-checks";
import type { TestUser } from "./users";

export const main = (page: Page) => page.getByRole("main");

/**
 * Next.js keeps the page before this one in the document, and holds a second
 * copy of a page while it streams in. Both are hidden, so look past them.
 */
export const text = (page: Page, content: string | RegExp) =>
  page.getByText(content).filter({ visible: true });
export const field = (page: Page, label: string) =>
  page.getByLabel(label).filter({ visible: true });

export async function logIn(page: Page, { email, password }: TestUser) {
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
}

/** Every new screen is checked and photographed in both themes. */
export async function inspect(page: Page, name: string) {
  const project = test.info().project.name;
  for (const theme of ["dark", "light"]) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);
    await expectNoSidewaysScroll(page);
    await expectTouchTargets(page);
    await expectAccessible(page);
    await page.screenshot({
      path: `test-results/screenshots/${name}-${theme}-${project}.png`,
      fullPage: true,
    });
  }
}
