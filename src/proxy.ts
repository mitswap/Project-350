import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

/** Pages for visitors. Everything else matched below needs a login. */
const VISITOR_PAGES = ["/login", "/signup"];

/**
 * Refreshes the session, and sends people to the right side of the login.
 * This is for convenience: each page and action checks the user again.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // These stop a CDN from storing one user's session for another.
          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    },
  );
  const { data, error } = await supabase.auth.getClaims();
  // The login service did not answer. The page then shows its error state.
  if (isAuthRetryableFetchError(error)) return response;

  const { pathname, search } = request.nextUrl;
  const isVisitorPage = VISITOR_PAGES.includes(pathname);
  if (Boolean(data) !== isVisitorPage) return response;

  const target = request.nextUrl.clone();
  target.search = "";
  if (data) {
    target.pathname = "/home";
  } else {
    target.pathname = "/login";
    if (pathname !== "/home")
      target.searchParams.set("next", pathname + search);
  }
  const redirect = NextResponse.redirect(target);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  matcher: [
    "/login",
    "/signup",
    "/home",
    "/onboarding",
    "/student/:path*",
    "/teacher/:path*",
    "/profile/:path*",
    "/password",
  ],
};
