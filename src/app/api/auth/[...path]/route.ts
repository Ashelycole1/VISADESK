import { NextResponse } from "next/server";
import { getAuth } from "@/server/auth/neon";
import { exec } from "@/server/db-exec";
import { hit, LIMITS } from "@/server/security/rate";

type Handlers = ReturnType<ReturnType<typeof getAuth>["handler"]>;
type Args = Parameters<Handlers["GET"]>;

const handle = (method: keyof Handlers) => (...args: Args) => getAuth().handler()[method](...args);

const TOO_MANY = NextResponse.json({ message: "Too many codes asked for. Wait an hour, then try again." }, { status: 429 });

/** Sign-in code requests are limited: 5 an hour per email, 20 an hour per network address. */
async function codeAllowed(request: Request): Promise<boolean> {
  if (!new URL(request.url).pathname.endsWith("/email-otp/send-verification-otp")) return true;
  const body = (await request.clone().json().catch(() => ({}))) as { email?: unknown };
  const email = String(body.email ?? "").trim().toLowerCase();
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (!(await hit(exec, `otp-ip:${ip}`, ...LIMITS.otpIp))) return false;
  return email ? hit(exec, `otp:${email}`, ...LIMITS.otpEmail) : true;
}

export const GET = handle("GET");
export async function POST(...args: Args) {
  if (!(await codeAllowed(args[0] as Request))) return TOO_MANY.clone();
  return handle("POST")(...args);
}
export const PUT = handle("PUT");
export const DELETE = handle("DELETE");
export const PATCH = handle("PATCH");
