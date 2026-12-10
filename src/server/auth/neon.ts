import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

/** The only place the Neon Auth server SDK is configured. */
export const auth = createNeonAuth({
  baseUrl: required("NEON_AUTH_BASE_URL"),
  cookies: { secret: required("NEON_AUTH_COOKIE_SECRET") },
});

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run \`neon env pull\` or fill in .env.local.`);
  return value;
}
