import type { NextRequest } from "next/server";
import { getAuth } from "@/server/auth/neon";

type Middleware = ReturnType<ReturnType<typeof getAuth>["middleware"]>;
let middleware: Middleware | undefined;

// Only checks that a session exists. Roles are checked in server code (requireRole).
export default function proxy(request: NextRequest) {
  middleware ??= getAuth().middleware({
    loginUrl: "/sign-in",
    publicRoutes: ["/", "/sign-in", "/sign-out"],
  });
  return middleware(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|brand/|api/cron/|api/webhooks/).*)"],
};
