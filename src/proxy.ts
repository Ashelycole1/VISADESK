import { auth } from "@/server/auth/neon";

// Only checks that a session exists. Roles are checked in server code (requireRole).
export default auth.middleware({
  loginUrl: "/sign-in",
  publicRoutes: ["/", "/sign-in", "/sign-out"],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|brand/).*)"],
};
