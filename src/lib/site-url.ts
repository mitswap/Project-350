/**
 * The public address, for social previews and the sitemap. Vercel sets
 * VERCEL_PROJECT_PRODUCTION_URL itself; elsewhere the app is on this computer.
 */
export function siteUrl(env: {
  [name: string]: string | undefined;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
}): URL {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(host ? `https://${host}` : "http://localhost:3000");
}
