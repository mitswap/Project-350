import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";

/** The names must be written out: the build replaces them with their values. */
export const browserClient = () =>
  createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  );
