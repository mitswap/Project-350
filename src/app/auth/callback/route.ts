import { secureFirstGoogleLogin } from "@/lib/auth/google";
import { safeNextPath } from "@/lib/auth/paths";
import { adminClient } from "@/lib/supabase/admin";
import { serverClient } from "@/lib/supabase/server";

/** A relative address, so a forged Host header cannot send users elsewhere. */
const goTo = (path: string) =>
  new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "private, no-store" },
  });

/** Google and the links in emails return here with a one-time code. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("error") === "access_denied") {
    return goTo("/login?notice=cancelled");
  }
  const code = searchParams.get("code");
  if (!code) return goTo("/login?notice=failed");

  const supabase = await serverClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return goTo("/login?notice=failed");
  try {
    if (await secureFirstGoogleLogin(adminClient(), data.user)) {
      await supabase.auth.signOut({ scope: "local" });
      return goTo("/login?notice=google-again");
    }
  } catch (failure) {
    console.error("Securing a Google login failed:", failure);
    await supabase.auth.signOut({ scope: "local" });
    return goTo("/login?notice=failed");
  }
  return goTo(safeNextPath(searchParams.get("next")));
}
