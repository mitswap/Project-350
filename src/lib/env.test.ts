import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const valid = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable-value",
  SUPABASE_SECRET_KEY: "secret-value",
  AI_MODE: "mock",
};

describe("parseEnv", () => {
  it("accepts mock mode without AI keys", () => {
    expect(parseEnv(valid).AI_MODE).toBe("mock");
  });

  it("names every missing variable in one message", () => {
    expect(() => parseEnv({})).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL[\s\S]*NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY[\s\S]*SUPABASE_SECRET_KEY[\s\S]*AI_MODE/,
    );
  });

  it("rejects a malformed URL", () => {
    expect(() =>
      parseEnv({ ...valid, NEXT_PUBLIC_SUPABASE_URL: "example" }),
    ).toThrow(/full URL/);
  });

  it("requires keys and model names in live mode", () => {
    expect(() => parseEnv({ ...valid, AI_MODE: "live" })).toThrow(
      /GOOGLE_GENERATIVE_AI_API_KEY[\s\S]*GROQ_API_KEY[\s\S]*AI_MODEL_FALLBACK/,
    );
  });

  it("refuses a secret key in the public variable without printing it", () => {
    const leaked = ["sb", "secret", "do-not-print"].join("_");
    let message = "";
    try {
      parseEnv({ ...valid, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: leaked });
    } catch (error) {
      message = String(error);
    }
    expect(message).toMatch(/contains a SECRET key/);
    expect(message).not.toContain("do-not-print");
  });
});
