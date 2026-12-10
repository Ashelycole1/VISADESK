import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { sql } from "@/db/client";
import { auth } from "./neon";
import { resolveAppUser, type AppUser, type AuthIdentity } from "./resolve";
import { homeFor, type Role } from "./route";

export type { AppUser, Role };

/** The signed-in identity from Neon Auth, or null. */
export async function getSession(): Promise<AuthIdentity | null> {
  await connection(); // per-request: never prerender a session lookup
  const { data } = await auth.getSession();
  const user = data?.user;
  if (!user?.email) return null;
  return { authUserId: user.id, email: user.email, name: user.name ?? "" };
}

const exec = async (text: string, params?: unknown[]) => ({ rows: (await sql.query(text, params)) as Record<string, unknown>[] });

/** The app user for this request. Anonymous → /sign-in; refused → signed out with a plain reason. */
export async function requireUser(): Promise<AppUser> {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const result = await resolveAppUser(session, { exec });
  if ("refuse" in result) redirect(`/sign-out?error=${result.refuse}`);
  return result;
}

/** Like requireUser, but sends people with another role to their own home. */
export async function requireRole(...roles: Role[]): Promise<AppUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}
