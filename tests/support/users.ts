import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { deleteAccount } from "../../src/lib/account/delete-account";
import type { Database } from "../../src/lib/supabase/database.types";

export type Client = SupabaseClient<Database>;
export type TestUser = { id: string; email: string; password: string };

// The callers have already checked that this is a test database.
function connect(keyName: string): Client {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env[keyName];
  if (!url || !key) throw new Error(`Set ${keyName} in .env.local.`);
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const adminClient = () => connect("SUPABASE_SECRET_KEY");
export const visitorClient = () =>
  connect("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");

/** Creates users for one test file and deletes them all afterwards. */
export function testUsers() {
  const admin = adminClient();
  const created: string[] = [];
  return {
    admin,
    async create(): Promise<TestUser> {
      const email = `test-${randomUUID()}@easyprep.example`;
      const password = randomUUID();
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error) throw error;
      created.push(data.user.id);
      return { id: data.user.id, email, password };
    },
    /** Also delete a user who signed up through the app. */
    async adopt(email: string) {
      const { data, error } = await admin.auth.admin.listUsers({
        perPage: 1000,
      });
      if (error) throw error;
      const user = data.users.find((candidate) => candidate.email === email);
      if (user) created.push(user.id);
    },
    async cleanUp() {
      for (const id of created) {
        const { data } = await admin.auth.admin.getUserById(id);
        if (data.user) await deleteAccount(admin, id);
      }
    },
  };
}

export async function signIn({ email, password }: TestUser): Promise<Client> {
  const client = visitorClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

export const onboard = (client: Client, role: "student" | "teacher") =>
  client.rpc("complete_onboarding", {
    p_role: role,
    p_name: "Test Person",
    p_language: "en",
    p_timezone: "Asia/Dhaka",
    p_is_adult: true,
  });
