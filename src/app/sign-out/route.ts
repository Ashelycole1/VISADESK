import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/server/auth/neon";

const REASONS = new Set(["domain", "inactive"]);

/** Signs the person out and returns them to /sign-in, carrying a known reason if there is one. */
export async function GET(request: NextRequest) {
  await auth.signOut();
  const reason = request.nextUrl.searchParams.get("error");
  const target = new URL("/sign-in", request.url);
  if (reason && REASONS.has(reason)) target.searchParams.set("error", reason);
  return NextResponse.redirect(target);
}
