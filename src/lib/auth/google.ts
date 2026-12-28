import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";

const CHECKED = "google_checked";

/**
 * New emails are not confirmed (see docs/DATABASE.md), so somebody could sign up
 * with another person's address and wait for them. Google proves who owns the
 * address: at the first Google login, remove any older password and close every
 * session. Returns true if the user must therefore log in again.
 * `admin` must use the secret key.
 */
export async function secureFirstGoogleLogin(
  admin: SupabaseClient,
  user: Pick<User, "id" | "app_metadata">,
): Promise<boolean> {
  const { providers = [], [CHECKED]: checked } = user.app_metadata;
  if (checked || !providers.includes("google")) return false;
  const hadPassword = providers.includes("email");
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    app_metadata: { [CHECKED]: true },
    // Changing the password this way also ends all sessions.
    ...(hadPassword && { password: crypto.randomUUID() + crypto.randomUUID() }),
  });
  if (error) throw error;
  return hadPassword;
}

async function readGoogleSetting(url: string, publishableKey: string) {
  "use cache";
  cacheLife("minutes");
  const response = await fetch(`${url}/auth/v1/settings`, {
    headers: { apikey: publishableKey },
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`Auth settings: ${response.status}`);
  const settings = (await response.json()) as {
    external?: { google?: boolean };
  };
  return settings.external?.google === true;
}

/** Whether the owner has set Google up. If not, its button is not shown. */
export async function isGoogleEnabled(url: string, publishableKey: string) {
  try {
    return await readGoogleSetting(url, publishableKey);
  } catch (error) {
    console.error("Could not read the auth settings:", error);
    return false;
  }
}
