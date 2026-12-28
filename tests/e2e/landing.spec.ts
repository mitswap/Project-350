import { expect, test } from "@playwright/test";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  expectTouchTargets,
  useLightTheme,
  watchForProblems,
} from "../support/page-checks";

for (const theme of ["dark", "light"] as const) {
  test(`landing page renders cleanly in the ${theme} theme`, async ({
    page,
  }, testInfo) => {
    if (theme === "light") await useLightTheme(page);
    const problems = watchForProblems(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await expectTouchTargets(page);
    await expectAccessible(page);
    await page.screenshot({
      path: `test-results/screenshots/home-${theme}-${testInfo.project.name}.png`,
      fullPage: true,
    });
    expect(problems).toEqual([]);
  });
}

for (const width of [360, 768, 1440]) {
  test(`landing page fits ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expectNoSidewaysScroll(page);
    await expect(
      page.getByRole("link", { name: "Try the star demo" }),
    ).toBeInViewport();
    // Exactly one of the two section menus is shown.
    await expect(
      page.getByRole("navigation", { name: "Page sections" }),
    ).toHaveCount(1);
    await page.screenshot({
      path: `test-results/screenshots/home-${width}.png`,
      fullPage: true,
    });
  });
}

test("content is readable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("[data-hero=still] svg")).toBeVisible();
  await page.getByText("Do the stars predict my exam?").click();
  await expect(page.getByText("An exam can always ask")).toBeVisible();
  await context.close();
});

test("the theme choice survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Switch between dark/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const browserBar = page.locator('meta[name="theme-color"]');
  await expect(browserBar).toHaveAttribute("content", "#eaf0f7");
  await page.reload();
  await expect(browserBar).toHaveAttribute("content", "#eaf0f7");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test.describe("star demo", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("shows the sample ratings with their reasons", async ({ page }) => {
    const demo = page.locator("#demo");
    await expect(demo.getByText("Sample data")).toBeVisible();
    await expect(demo.getByText("They do not predict the exam.")).toBeVisible();

    const sorting = demo
      .locator("li", { hasText: "Sorting algorithms" })
      .first();
    await expect(sorting.getByRole("img")).toHaveAccessibleName(
      "5 out of 5 stars",
    );
    await sorting.locator("summary").click();
    await expect(sorting.getByText("Why this rating?")).toBeVisible();
    await expect(sorting.getByText(/In 4 of 5 selected papers/)).toBeVisible();
    await expect(sorting.getByText("Trace quicksort")).toBeVisible();
  });

  test("recalculates when papers change", async ({ page }) => {
    const demo = page.locator("#demo");
    const hashing = demo.locator("li", { hasText: "Hashing" }).first();
    await expect(hashing.getByRole("img")).toHaveAccessibleName(
      "2 out of 5 stars",
    );
    for (const year of ["2020", "2021", "2022"]) {
      await demo.getByRole("button", { name: year }).click();
    }
    await expect(demo.getByText(/Low confidence/)).toBeVisible();
    // 2023 and 2024 left: 0.6/2 + 0.25*10/22 + 0.15*2/3 = 0.5136.
    await expect(hashing.getByRole("img")).toHaveAccessibleName(
      "3 out of 5 stars",
    );
    await expect(hashing.getByText("0.51").first()).toBeVisible();
  });

  test("filters and handles having no papers", async ({ page }) => {
    const demo = page.locator("#demo");
    await demo.getByRole("radio", { name: "Not seen yet" }).click();
    await expect(demo.getByText("Showing 1 of 7 topics")).toBeVisible();
    await expect(demo.getByText("Heaps and priority queues")).toBeVisible();
    await expect(demo.getByText("Hashing")).toHaveCount(0);

    for (const year of ["2020", "2021", "2022", "2023", "2024"]) {
      await demo.getByRole("button", { name: year }).click();
    }
    await expect(demo.getByText("No papers selected")).toBeVisible();
    await demo.getByRole("button", { name: "Select all papers" }).click();
    await expect(demo.getByText("from 5 papers")).toBeVisible();
  });
});

test("unknown addresses show the 404 page", async ({ page }, testInfo) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);
  await page.screenshot({
    path: `test-results/screenshots/404-${testInfo.project.name}.png`,
  });
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL("/");
});

test("the styleguide does not exist in production", async ({ request }) => {
  expect((await request.get("/styleguide")).status()).toBe(404);
  expect((await request.get("/styleguide/crash")).status()).toBe(404);
});

test("search and social metadata is complete", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/EasyPrep/);
  for (const selector of [
    'meta[name="description"]',
    'meta[property="og:title"]',
    'meta[property="og:image:alt"]',
    'meta[name="twitter:card"]',
  ]) {
    await expect(page.locator(selector)).toHaveAttribute("content", /.+/);
  }
  for (const path of [
    "/opengraph-image",
    "/icon.svg",
    "/apple-icon.png",
    "/favicon.ico",
    "/robots.txt",
    "/sitemap.xml",
  ]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});
