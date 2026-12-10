import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

type NeonAuth = ReturnType<typeof createNeonAuth>;
let instance: NeonAuth | undefined;

/**
 * The only place the Neon Auth server SDK is configured. Built on first use, not at import,
 * so `next build` never needs auth secrets.
 */
export function getAuth(): NeonAuth {
  instance ??= createNeonAuth({
    baseUrl: required("NEON_AUTH_BASE_URL"),
    cookies: { secret: required("NEON_AUTH_COOKIE_SECRET") },
  });
  return instance;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run \`neon env pull\` or fill in .env.local.`);
  return value;
}
