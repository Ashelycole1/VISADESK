import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSql } from "@/db/client";
import { recordRefusal, recordSignIn } from "@/server/audit/audit";
import { getAuth } from "./neon";
import { resolveAppUser, type AppUser, type AuthIdentity } from "./resolve";
import { homeFor, type Role } from "./route";

export type { AppUser, Role };

/** The signed-in identity from Neon Auth, or null. */
export async function getSession(): Promise<(AuthIdentity & { sessionId: string }) | null> {
  await connection(); // per-request: never prerender a session lookup
  const { data } = await getAuth().getSession();
  const user = data?.user;
  if (!user?.email) return null;
  return { authUserId: user.id, email: user.email, name: user.name ?? "", sessionId: data?.session?.id ?? "" };
}

const exec = async (text: string, params?: unknown[]) => ({ rows: (await getSql().query(text, params)) as Record<string, unknown>[] });

/** The app user for this request. Anonymous → /sign-in; refused → signed out with a plain reason. */
export async function requireUser(): Promise<AppUser> {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const result = await resolveAppUser(session, { exec });
  if ("refuse" in result) {
    await recordRefusal(session.email, result.refuse, exec);
    redirect(`/sign-out?error=${result.refuse}`);
  }
  if (session.sessionId) await recordSignIn(result, session.sessionId, exec);
  return result;
}

/** Like requireUser, but sends people with another role to their own home. */
export async function requireRole(...roles: Role[]): Promise<AppUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}
