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
 * Deletes a user's files, then the user; the database deletes their rows.
 * Files go first: if that fails, the account still exists and can try again.
 * `admin` must use the secret key.
 */
export async function deleteAccount(admin: SupabaseClient, userId: string) {
  await deleteFiles(admin, userId);
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw error;
  // Without a profile no upload is accepted, so this catches the last one.
  await deleteFiles(admin, userId);
}
