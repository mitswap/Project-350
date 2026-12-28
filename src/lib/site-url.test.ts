import { expect, it } from "vitest";
import { siteUrl } from "./site-url";

it("uses the production domain on Vercel", () => {
  expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "a.vercel.app" }).href).toBe(
    "https://a.vercel.app/",
  );
});

it("falls back to this computer", () => {
  expect(siteUrl({}).href).toBe("http://localhost:3000/");
});
