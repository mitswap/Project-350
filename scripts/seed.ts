/**
 * `npm run seed`: creates a demo teacher and student with a small class, in
 * easyprep-dev or a local stack only. Running it again starts them afresh.
 * The password comes from SEED_PASSWORD, so it is never in the repo.
 */
import { createClient } from "@supabase/supabase-js";
import { deleteAccount } from "../src/lib/account/delete-account.ts";
import type { Database } from "../src/lib/supabase/database.types.ts";
import {
  assertSafeTestTarget,
  loadLocalEnv,
} from "../tests/support/test-target.ts";
import { seedClass } from "./seed-class.ts";

loadLocalEnv();
const url = assertSafeTestTarget(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.DEV_SUPABASE_PROJECT_REF,
);
const password = process.env.SEED_PASSWORD;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!secretKey || !password || password.length < 8) {
  console.error(
    "Set SUPABASE_SECRET_KEY, and SEED_PASSWORD with at least 8 characters, in .env.local.",
  );
  process.exit(1);
}

const EMAILS = ["teacher@easyprep.example", "student@easyprep.example"];
const admin = createClient<Database>(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

for (let page = 1; ; page++) {
  const { data, error } = await admin.auth.admin.listUsers({
    page,
    perPage: 1000,
  });
  if (error) throw error;
  for (const user of data.users) {
    if (user.email && EMAILS.includes(user.email)) {
      await deleteAccount(admin, user.id);
    }
  }
  if (data.users.length < 1000) break;
}

const ids: string[] = [];
for (const email of EMAILS) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  ids.push(data.user.id);
}
const [teacherId, studentId] = ids;
if (!teacherId || !studentId) throw new Error("Demo users were not created.");
await seedClass(admin, teacherId, studentId);
console.log(`Seeded ${EMAILS.join(" and ")}. The password is SEED_PASSWORD.`);
