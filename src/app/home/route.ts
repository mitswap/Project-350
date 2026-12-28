import { HOME } from "@/lib/auth/paths";
import { getViewer } from "@/lib/auth/viewer";

/** Sends a signed-in user to the right start page. */
export async function GET() {
  const viewer = await getViewer();
  const path = !viewer
    ? "/login"
    : viewer.profile
      ? HOME[viewer.profile.role]
      : "/onboarding";
  return new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "private, no-store" },
  });
}
