import { connection } from "next/server";
import { parseEnv } from "@/lib/env";
import { checkHealth } from "@/lib/health";

export async function GET() {
  // Opt out of prerendering: health must be measured on every request.
  await connection();
  const env = parseEnv(process.env);
  const report = await checkHealth(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
  return Response.json(report, {
    status: report.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
