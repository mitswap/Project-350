import { expect, test } from "@playwright/test";

test("health endpoint reports app and database", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(await response.json()).toEqual({
    status: "ok",
    app: "ok",
    database: "ok",
  });
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
});
