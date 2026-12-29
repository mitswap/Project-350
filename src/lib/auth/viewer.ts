import "server-only";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { serverClient } from "@/lib/supabase/server";
import { HOME, type Role } from "./paths";

/**
 * The signed-in user, or null. The token is verified, and the role is read from
 * the database, never from the token or from anything the user can edit.
 */
export const getViewer = cache(async () => {
  // Keeps private content out of prefetched shells. Checking a token also needs
  // the current time, which a shell may not read.
  await connection();
  const supabase = await serverClient();
  const { data, error } = await supabase.auth.getClaims();
  // "The login service did not answer" is not "you are logged out".
  if (isAuthRetryableFetchError(error)) throw error;
  if (!data) return null;

  const { sub: id, email, user_metadata: metadata } = data.claims;
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, name, language, timezone")
    .eq("id", id)
    .maybeSingle();
  if (profileError) throw new Error(profileError.message);

  const name: unknown = metadata?.full_name;
  return {
    id,
    email: email ?? "",
    /** From Google. Only a suggestion for the onboarding form. */
    suggestedName: typeof name === "string" ? name.slice(0, 80) : "",
    profile,
  };
});

/** For pages and actions that need a finished account of any role. */
export async function requireProfile() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (!viewer.profile) redirect("/onboarding");
  return { ...viewer, profile: viewer.profile };
}

/** Call this in every page and action of one role, not only in its layout. */
export async function requireRole(role: Role) {
  const viewer = await requireProfile();
  if (viewer.profile.role !== role) redirect(HOME[viewer.profile.role]);
  return viewer;
}
