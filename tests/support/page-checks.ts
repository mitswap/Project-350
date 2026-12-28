import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** The button Next.js adds under `next dev`. It is not part of the app. */
const DEV_TOOLS = "nextjs-portal";

/** Collects console errors and failed requests from now on. */
export function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
  return problems;
}

export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .exclude(DEV_TOOLS)
    .analyze();
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map((n) => n.html),
    })),
  ).toEqual([]);
}

/** Every button and link meant for touch must be at least 44 px high. */
export async function expectTouchTargets(page: Page) {
  const small = await page
    .locator("button:visible, a:visible, summary:visible")
    .evaluateAll(
      (nodes, devTools) =>
        nodes
          .filter((node) => {
            const root = node.getRootNode();
            return !(root instanceof ShadowRoot && root.host.matches(devTools));
          })
          .filter((node) => !node.classList.contains("sr-only"))
          .filter((node) => node.getBoundingClientRect().height < 44)
          .map((node) => node.outerHTML.slice(0, 120)),
      DEV_TOOLS,
    );
  expect(small).toEqual([]);
}

export const useLightTheme = (page: Page) =>
  page.addInitScript(() => localStorage.setItem("theme", "light"));
