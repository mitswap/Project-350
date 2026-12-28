import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, watchForProblems } from "../support/page-checks";

/** Text found only in the three.js library. */
const THREE_MARKER = "THREE.WebGLRenderer";

// One at a time: emulated 3D uses the whole processor.
test.describe.configure({ mode: "default" });

// Test browsers have no graphics chip, so WebGL runs on the processor.
test.use({
  launchOptions: {
    args: ["--enable-unsafe-swiftshader"],
  },
});

/** The app refuses slow software WebGL; hide that one fact for the test. */
const allowSoftwareWebgl = (page: Page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      options?: object,
    ) {
      return original.call(this, type, {
        ...options,
        failIfMajorPerformanceCaveat: false,
      });
    } as typeof original;
    const read = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name: number) {
      const value = read.call(this, name);
      return typeof value === "string" && value.includes("SwiftShader")
        ? "Test GPU"
        : value;
    };
    // CI runners can have fewer cores than the app asks for.
    Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 });
  });

const hero = (page: Page) => page.locator("[data-hero]");

async function scriptsOf(page: Page, urls: string[]) {
  const sources: string[] = [];
  for (const url of urls) {
    sources.push(await (await page.request.get(url)).text());
  }
  return sources;
}

test("3D starts, can be paused, and stops off screen", async ({
  page,
}, testInfo) => {
  await allowSoftwareWebgl(page);
  const problems = watchForProblems(page);
  await page.goto("/");
  await expect(hero(page)).toHaveAttribute("data-hero", "3d", {
    timeout: 20_000,
  });
  await expect(hero(page)).toHaveAttribute("data-running", "true");
  await expect(page.locator("canvas")).toBeVisible();
  await page.getByRole("button", { name: "Pause the animation" }).click();
  await expect(hero(page)).toHaveAttribute("data-running", "false");
  await page.screenshot({
    path: `test-results/screenshots/hero-3d-${testInfo.project.name}.png`,
  });
  await page.getByRole("button", { name: "Play the animation" }).click();
  await expect(hero(page)).toHaveAttribute("data-running", "true");

  await page.locator("footer").scrollIntoViewIfNeeded();
  await expect(hero(page)).toHaveAttribute("data-running", "false");
  await expectAccessible(page);
  expect(problems).toEqual([]);
});

test("3D code is not in the first load", async ({ page }) => {
  await allowSoftwareWebgl(page);
  const loaded = new Set<string>();
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") {
      loaded.add(response.url());
    }
  });
  await page.goto("/");
  const html = await (await page.request.get("/")).text();
  const initial = [...html.matchAll(/\/_next\/static\/[^"'\\]+?\.js/g)].map(
    ([path]) => new URL(path, page.url()).href,
  );
  expect(initial.length).toBeGreaterThan(0);
  expect((await scriptsOf(page, initial)).join("")).not.toContain(THREE_MARKER);

  // The marker is real: the code does arrive later, on a capable device.
  await expect(hero(page)).toHaveAttribute("data-hero", "3d", {
    timeout: 20_000,
  });
  expect((await scriptsOf(page, [...loaded])).join("")).toContain(THREE_MARKER);
});

async function expectStill(page: Page) {
  const scripts: string[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") {
      scripts.push(response.url());
    }
  });
  await page.goto("/");
  // Set once the page has been idle and the device check has run.
  await expect(hero(page)).toHaveAttribute("data-checked", "true", {
    timeout: 10_000,
  });
  await expect(hero(page)).toHaveAttribute("data-hero", "still");
  await expect(hero(page).locator("svg").first()).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  expect((await scriptsOf(page, scripts)).join("")).not.toContain(THREE_MARKER);
}

test("reduced motion shows the still picture", async ({ page }) => {
  await allowSoftwareWebgl(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expectStill(page);
});

test("software WebGL shows the still picture", async ({ page }) => {
  await expectStill(page);
});

test("no WebGL shows the still picture", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      options?: object,
    ) {
      return type.startsWith("webgl")
        ? null
        : original.call(this, type, options);
    } as typeof original;
  });
  await expectStill(page);
});

test("a lost graphics context returns to the still picture", async ({
  page,
}) => {
  await allowSoftwareWebgl(page);
  await page.goto("/");
  await expect(hero(page)).toHaveAttribute("data-hero", "3d", {
    timeout: 20_000,
  });
  await page
    .locator("canvas")
    .evaluate((canvas) =>
      canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true })),
    );
  await expect(hero(page)).toHaveAttribute("data-hero", "still");
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("a paused scene survives a resize", async ({ page }) => {
  await allowSoftwareWebgl(page);
  await page.goto("/");
  await expect(hero(page)).toHaveAttribute("data-hero", "3d", {
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Pause the animation" }).click();
  const canvas = page.locator("canvas");
  const pixels = () =>
    canvas.evaluate((node) => (node as HTMLCanvasElement).width);
  const before = await pixels();
  await page.setViewportSize({ width: 340, height: 800 });
  // Resizing the drawing area is what clears it.
  await expect.poll(pixels).not.toBe(before);

  // A blank canvas looks the same as a hidden one.
  const look = () => hero(page).screenshot({ animations: "disabled" });
  const drawn = await look();
  await canvas.evaluate((node) => (node.style.visibility = "hidden"));
  expect(drawn.equals(await look())).toBe(false);
});
