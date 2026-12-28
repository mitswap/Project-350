const PATTERNS: [name: string, pattern: RegExp][] = [
  ["Supabase secret key", /sb_secret_[\w-]{20,}/],
  ["Supabase access token", /sbp_[\w-]{30,}/],
  ["Google API key", /AIza[\w-]{35}/],
  ["Google API key", /\bAQ\.[\w-]{30,}/],
  ["Groq API key", /gsk_[A-Za-z0-9]{40,}/],
  ["Google OAuth secret", /GOCSPX-[\w-]{20,}/],
  ["GitHub token", /\b(?:gh[pousr]_|github_pat_)\w{30,}/],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["database URL with password", /postgres(?:ql)?:\/\/[^\s:@/]+:[^\s@[<$]+@/],
];

const JWT = /eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g;

/** Returns the kinds of secret found in the text, never the values. */
export function findSecrets(
  text: string,
  knownValues: Record<string, string | undefined> = {},
): string[] {
  const found = new Set<string>();
  for (const [name, pattern] of PATTERNS) {
    if (pattern.test(text)) found.add(name);
  }
  for (const [, payload] of text.matchAll(JWT)) {
    const decoded = Buffer.from(payload ?? "", "base64url").toString("utf8");
    if (/"role"\s*:\s*"service_role"/.test(decoded)) {
      found.add("Supabase service_role key");
    }
  }
  for (const [name, value] of Object.entries(knownValues)) {
    // Short values would match by accident.
    if (value && value.length >= 12 && text.includes(value)) {
      found.add(`value of ${name}`);
    }
  }
  return [...found];
}
