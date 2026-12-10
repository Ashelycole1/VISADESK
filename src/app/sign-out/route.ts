import { connection, NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/server/auth/neon";

const REASONS = new Set(["domain", "inactive", "idle"]);

/** Signs the person out and returns them to /sign-in, carrying a known reason if there is one. */
export async function GET(request: NextRequest) {
  await connection(); // per-request only: never run sign-out at build time
  await getAuth().signOut();
  const reason = request.nextUrl.searchParams.get("error");
  const target = new URL("/sign-in", request.url);
  if (reason && REASONS.has(reason)) target.searchParams.set("error", reason);
  const res = NextResponse.redirect(target);
  res.cookies.delete({ name: "vd_seen", path: "/" });
  return res;
}
