const origin = (url?: string) => {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
};

/**
 * Security headers for every response (TECHNICAL-DESIGN section 12).
 * No CSP nonce: nonces would make every page dynamic under cacheComponents, so inline scripts are allowed instead.
 * photoConversion: the student pages that take photos load heic2any, which compiles its decoder with `new Function`.
 */
export function securityHeaders(env: { storage?: string; sentry?: string; dev?: boolean; photoConversion?: boolean }): { key: string; value: string }[] {
  const storage = origin(env.storage);
  const sentry = origin(env.sentry);
  const list = (...items: (string | null | false | undefined)[]) => items.filter(Boolean).join(" ");
  const csp = [
    "default-src 'self'",
    `script-src ${list("'self'", "'unsafe-inline'", (env.dev || env.photoConversion) && "'unsafe-eval'")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${list("'self'", "data:", "blob:", storage)}`,
    "font-src 'self'",
    `connect-src ${list("'self'", storage, sentry, env.dev && "ws:")}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    !env.dev && "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");
  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
    { key: "X-Frame-Options", value: "DENY" },
  ];
}
