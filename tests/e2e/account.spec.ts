import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  expectAccessible,
  expectNoSidewaysScroll,
  expectTouchTargets,
  watchForProblems,
} from "../support/page-checks";
import { testUsers, type TestUser } from "../support/users";

const users = testUsers();
test.afterAll(() => users.cleanUp());
test.use({
  timezoneId: "Asia/Dhaka",
  // Without a graphics chip, the moving background takes a whole processor
  // core for as long as a page is open. landing.spec.ts tests it.
  contextOptions: { reducedMotion: "reduce" },
});
// Long journeys, with every step waiting for a real login service.
test.describe.configure({ timeout: 120_000 });

const PROTECTED = [
  "/home",
  "/onboarding",
  "/student",
  "/teacher",
  "/profile",
  "/password",
];

const main = (page: Page) => page.getByRole("main");

/**
 * Next.js keeps the page before this one in the document, and holds a second
 * copy of a page while it streams in. Both are hidden, so look past them.
 */
const text = (page: Page, content: string | RegExp) =>
  page.getByText(content).filter({ visible: true });
const field = (page: Page, label: string) =>
  page.getByLabel(label).filter({ visible: true });

async function logIn(page: Page, { email, password }: TestUser) {
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
}

/** Uses its own tab: Next.js follows a streamed redirect with a late refresh. */
async function expectRedirect(page: Page, from: string, to: string) {
  const tab = await page.context().newPage();
  await tab.goto(from);
  await expect(tab, from).toHaveURL(to);
  await tab.close();
}

/** Every new screen is checked and photographed in both themes. */
async function inspect(page: Page, name: string) {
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

test("logged-out visitors are sent to the login page", async ({
  page,
  request,
}) => {
  for (const path of PROTECTED) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    const target = new URL(response.headers().location ?? "", "http://x");
    expect(target.pathname, path).toBe("/login");
    expect(target.searchParams.get("next"), path).toBe(
      path === "/home" ? null : path,
    );
  }
  const problems = watchForProblems(page);
  await page.goto("/teacher");
  await expect(page).toHaveURL("/login?next=%2Fteacher");
  await expect(field(page, "Email")).toBeVisible();
  await inspect(page, "login");
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible();
  await expect(field(page, "Password")).toBeVisible();
  await inspect(page, "signup");
  expect(problems).toEqual([]);
});

test("a failed or cancelled return from Google is explained", async ({
  page,
}) => {
  await page.goto("/auth/callback?error=access_denied");
  await expect(text(page, "The login was cancelled.")).toBeVisible();
  for (const query of ["", "?code=forged&next=//evil.example"]) {
    await page.goto(`/auth/callback${query}`);
    await expect(main(page).getByRole("alert")).toContainText("did not work");
    await expect(page).toHaveURL("/login?notice=failed");
  }
});

test("forgot password is absent until email is set up", async ({ page }) => {
  test.skip(process.env.PASSWORD_RESET_EMAIL === "on", "Email is set up.");
  expect((await page.goto("/forgot-password"))?.status()).toBe(404);
  await page.goto("/login");
  await expect(field(page, "Email")).toBeVisible();
  await expect(page.getByText("Forgot password")).toHaveCount(0);
});

test("a visitor signs up with an email and password", async ({ page }) => {
  const email = `test-${randomUUID()}@easyprep.example`;
  await page.goto("/signup");
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(randomUUID());
  await page.getByRole("button", { name: "Create account" }).click();
  try {
    await expect(page).toHaveURL("/onboarding");
    await expect(text(page, `Logged in as ${email}`)).toBeVisible();
  } finally {
    await users.adopt(email);
  }
});

test("a student sets up, edits and leaves", async ({ page }) => {
  const user = await users.create();
  await page.goto("/login?next=//evil.example");
  await logIn(page, { ...user, password: "wrong-password" });
  await expect(main(page).getByRole("alert")).toContainText("not correct");
  await inspect(page, "login-error");

  const problems = watchForProblems(page);
  await logIn(page, user);
  await expect(page).toHaveURL("/onboarding");
  await expectRedirect(page, "/student", "/onboarding");

  await page.getByRole("button", { name: "Start using EasyPrep" }).click();
  await expect(text(page, "Choose student or teacher.")).toBeVisible();
  await expect(text(page, /only for people aged 18/)).toBeVisible();
  await inspect(page, "onboarding");
  await page.getByRole("radio", { name: /Student/ }).check();
  await field(page, "Name").fill("রহিমা Khatun");
  await page.getByRole("button", { name: "Start using EasyPrep" }).click();
  await expect(text(page, /only for people aged 18/)).toBeVisible();
  // An error must not empty the form.
  await expect(field(page, "Name")).toHaveValue("রহিমা Khatun");
  await expect(page.getByRole("radio", { name: /Student/ })).toBeChecked();
  await page.getByRole("checkbox", { name: /18 years/ }).check();
  await page.getByRole("button", { name: "Start using EasyPrep" }).click();

  await expect(page).toHaveURL("/student");
  await expect(
    page.getByRole("heading", { name: "Hello, রহিমা Khatun" }),
  ).toBeVisible();
  await inspect(page, "student");

  // Pages for other people: teachers, visitors and new users.
  for (const path of ["/teacher", "/onboarding", "/login", "/signup"]) {
    await expectRedirect(page, path, "/student");
  }

  await page
    .getByRole("navigation", { name: "Main menu" })
    .getByRole("link", { name: "Profile" })
    .click();
  await expect(field(page, "Timezone")).toHaveValue("Asia/Dhaka");
  await field(page, "Study language").selectOption("bn");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(text(page, "Your profile is saved.")).toBeVisible();
  await page.reload();
  await expect(field(page, "Study language")).toHaveValue("bn");
  await inspect(page, "profile");

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(text(page, "You are logged out.")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/profile");
  await expect(page).toHaveURL("/login?next=%2Fprofile");
  expect(problems).toEqual([]);
});

test("a teacher changes the password and deletes the account", async ({
  page,
}) => {
  const user = await users.create();
  await users.admin.from("profiles").insert({
    id: user.id,
    role: "teacher",
    name: "Test Teacher",
    adult_confirmed_at: new Date().toISOString(),
  });
  await page.goto("/login");
  await logIn(page, user);
  await expect(page).toHaveURL("/teacher");
  await expect(text(page, "Hello, Test Teacher")).toBeVisible();
  await inspect(page, "teacher");
  await expectRedirect(page, "/student", "/teacher");

  await page.goto("/password");
  await field(page, "New password").fill(user.password);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(text(page, "already your password")).toBeVisible();
  await field(page, "New password").fill(randomUUID());
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(text(page, "Your new password is saved.")).toBeVisible();
  await inspect(page, "password");

  await page.goto("/profile");
  await text(page, "Delete account").click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(text(page, "Type DELETE in capital")).toBeVisible();
  await inspect(page, "delete-account");
  await field(page, "Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(text(page, "files are deleted")).toBeVisible();
  const { data } = await users.admin.auth.admin.getUserById(user.id);
  expect(data.user).toBeNull();
});
