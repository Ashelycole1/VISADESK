import { NextResponse, type NextRequest } from "next/server";
import { idleExpired } from "@/domain/auth/idle";
import { getAuth } from "@/server/auth/neon";

type Middleware = ReturnType<ReturnType<typeof getAuth>["middleware"]>;
let middleware: Middleware | undefined;

// Checks that a session exists, and ends staff sessions after 8 hours idle. Roles are checked in server code (requireRole).
export default async function proxy(request: NextRequest) {
  middleware ??= getAuth().middleware({
    loginUrl: "/sign-in",
    publicRoutes: ["/", "/sign-in", "/sign-out"],
  });
  const path = request.nextUrl.pathname;
  const staff = path === "/staff" || path.startsWith("/staff/");
  const now = Date.now();
  if (staff && idleExpired(request.cookies.get("vd_seen")?.value, now)) {
    return NextResponse.redirect(new URL("/sign-out?error=idle", request.url));
  }
  const res = await middleware(request);
  // Every staff page view, and /home right after sign-in, counts as activity. The cookie outlives the
  // idle window so an old value is still there to be judged.
  if ((staff || path === "/home") && res && res.status < 400) {
    res.cookies.set("vd_seen", String(now), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 30 * 86_400 });
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|brand/|icons/|vendor/|sw.js|offline.html|manifest.webmanifest|api/cron/|api/webhooks/).*)"],
};
