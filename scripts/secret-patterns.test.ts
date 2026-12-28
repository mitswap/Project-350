import { describe, expect, it } from "vitest";
import { findSecrets } from "./secret-patterns";

// Fake secrets are assembled at run time so the repo scan does not flag them.
const jwt = (role: string) =>
  [{ alg: "HS256" }, { role }, { signature: "fake" }]
    .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
    .join(".");

describe("findSecrets", () => {
  it.each([
    ["Supabase secret key", "sb_" + "secret_" + "a".repeat(24)],
    ["Google API key", "AI" + "za" + "a".repeat(35)],
    ["Groq API key", "gs" + "k_" + "a".repeat(52)],
    [
      "database URL with password",
      "postgresql://postgres:" + "hunter2" + "@db.example.com",
    ],
    ["Supabase service_role key", jwt("service_role")],
  ])("detects a %s", (name, value) => {
    expect(findSecrets(`const x = "${value}";`)).toEqual([name]);
  });

  it("ignores public keys, prefixes and placeholders", () => {
    const text = `sb_publishable_${"a".repeat(24)} sb_secret_ ${jwt("anon")} postgresql://postgres:[PASSWORD]@host`;
    expect(findSecrets(text)).toEqual([]);
  });

  it("detects known values but never returns them", () => {
    const secret = "an-unusual-secret-value";
    const found = findSecrets(`x=${secret}`, { MY_KEY: secret });
    expect(found).toEqual(["value of MY_KEY"]);
  });
});
