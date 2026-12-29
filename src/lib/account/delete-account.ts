import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "documents";
const BATCH = 1000;

/** Files sit directly in "<user id>/"; the storage policy allows no deeper. */
async function deleteFiles(admin: SupabaseClient, userId: string) {
  const bucket = admin.storage.from(BUCKET);
  for (;;) {
    const { data: files, error } = await bucket.list(userId, { limit: BATCH });
    if (error) throw error;
    if (files.length === 0) return;
    const { data: removed, error: removeError } = await bucket.remove(
      files.map(({ name }) => `${userId}/${name}`),
    );
    if (removeError) throw removeError;
    if (removed.length === 0) throw new Error("Stored files were not deleted");
  }
}

/**
 * Deletes the profile (with it go all rows, and the right to upload), then the
 * files, then the login. The login goes last, so that after a failure the user
 * can still log in and try again. `admin` must use the secret key.
 */
export async function deleteAccount(admin: SupabaseClient, userId: string) {
  const { error: profileError } = await admin
    .from("profiles")
    .delete()
    .eq("id", userId);
  if (profileError) throw profileError;
  await deleteFiles(admin, userId);
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw error;
}
