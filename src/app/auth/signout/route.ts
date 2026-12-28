import { serverClient } from "@/lib/supabase/server";

/**
 * A plain form posts here, so the browser loads a new page and forgets what it
 * showed before. Login cookies are SameSite=Lax: other sites cannot use this.
 */
export async function POST() {
  const supabase = await serverClient();
  await supabase.auth.signOut({ scope: "local" });
  return new Response(null, {
    status: 303,
    headers: { Location: "/login?notice=signed-out" },
  });
}
