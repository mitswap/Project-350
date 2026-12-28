export type Role = "student" | "teacher";

export const HOME: Record<Role, string> = {
  student: "/student",
  teacher: "/teacher",
};

const BASE = "http://internal.invalid";

/** Follows `next` only inside this site, so a link cannot send users away. */
export function safeNextPath(next: unknown, fallback = "/home"): string {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  if (!URL.canParse(next, BASE)) return fallback;
  const url = new URL(next, BASE);
  // Browsers read "//host" and "/\host" as another site.
  if (url.origin !== BASE || url.pathname.startsWith("//")) return fallback;
  return url.pathname + url.search;
}
