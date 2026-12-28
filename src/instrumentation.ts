import { parseEnv } from "@/lib/env";

/** Runs once when a server instance starts, so bad settings fail loudly. */
export function register() {
  parseEnv(process.env);
}
