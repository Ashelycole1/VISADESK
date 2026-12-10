import type { NextConfig } from "next";
import { securityHeaders } from "./src/server/security/headers";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  async headers() {
    const sentry = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;
    return [
      {
        source: "/:path*",
        headers: securityHeaders({ storage: process.env.AWS_ENDPOINT_URL_S3, sentry, dev: process.env.NODE_ENV !== "production" }),
      },
      {
        // Listed last so it wins: the student pages take photos, and the iPhone (HEIC) converter needs eval.
        source: "/student/:path*",
        headers: securityHeaders({ storage: process.env.AWS_ENDPOINT_URL_S3, sentry, dev: process.env.NODE_ENV !== "production", photoConversion: true }),
      },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
