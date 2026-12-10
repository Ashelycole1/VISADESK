# Visa Desk Plan 6: Hardening and Pilot Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the MVP safe to pilot: security headers and CSP, rate limits, the staff idle timeout, an installable PWA, error monitoring without personal data, accessibility and acceptance checks, CI, and the production release.

**Architecture:** Headers live in `next.config.ts`. Rate limits are a Postgres table (`rate_hits`) counted per key over a sliding window, so they hold across serverless instances. The idle timeout is a `vd_seen` cookie that `src/proxy.ts` refreshes on staff requests. Sentry runs only when `SENTRY_DSN` is set, and a scrubber removes personal data before events leave.

**Tech Stack:** Next.js 16.5 (cacheComponents), Neon Postgres, PGlite tests, Vitest, Playwright + @axe-core/playwright, @sentry/nextjs, GitHub Actions.

**Spec:** `docs/TECHNICAL-DESIGN.md` (sections 4, 12, 13, 15), `docs/PRD.md` (FR-2, NFR table, section 10).

## Global Constraints

- CSP allows only the app origin, the storage endpoint for images (`AWS_ENDPOINT_URL_S3`) and Sentry. HTTPS only with HSTS.
- Rate limits: sign-in code requests 5 per hour per email and 20 per hour per IP; upload signing 30 per hour per student.
- Staff sessions expire after 8 hours of inactivity.
- PWA manifest: `name: "Cavendish Visa Desk"`, `short_name: "Visa Desk"`, `theme_color: "#213769"`, `background_color: "#213769"`, icons 192/512 plus a maskable 512 (crest on navy).
- Passport numbers, emails and names never in Sentry events or logs.
- Production database writes (the 0002 migration) need the user's explicit approval. Commits under the user's name only, no co-author trailer.

## Review Focus

1. A legitimate upload under the new CSP: browser-image-compression and heic2any use blob workers; `worker-src 'self' blob:` and `img-src blob: data:` must allow them (checked in the browser, Task 1).
2. A rate-limited request must get a plain sentence, not a crash: 429 with `{ error }` (Task 2 test).
3. A student is never logged out by the staff idle rule (Task 3 test).
4. An event with an email in its message reaches Sentry with the email removed (Task 5 test).
5. Pages that fail axe on a phone viewport, not only desktop (Task 6 runs both projects).

---

### Task 1: Security headers and CSP

**Files:** Create `src/server/security/headers.ts`; modify `next.config.ts`; test `tests/server/security/headers.test.ts`.

**Interfaces:** Produces `securityHeaders(env: { storage?: string; sentry?: string; dev?: boolean }): { key: string; value: string }[]`.

- [ ] Test: CSP contains `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `worker-src 'self' blob:`, the storage origin in `img-src` and `connect-src`, the Sentry origin in `connect-src` when given and not otherwise; `'unsafe-eval'` only when `dev`. Also `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, `X-Frame-Options: DENY`.
- [ ] Run, watch fail; implement; run, pass.
- [ ] Wire into `next.config.ts` `headers()` for `/:path*` using `process.env.AWS_ENDPOINT_URL_S3`, `SENTRY_DSN` origin, `NODE_ENV !== "production"`. `script-src 'self' 'unsafe-inline'` (no nonce: nonces force every page dynamic under cacheComponents).
- [ ] Build, open sign-in, student documents (upload one photo on dev) and staff review in the browser; no CSP violations in the console.
- [ ] Commit `feat: security headers and content security policy`.

### Task 2: Rate limits

**Files:** Create `src/db/migrations/0002_rate_hits.sql`, `src/server/security/rate.ts`; modify `src/app/api/uploads/sign/route.ts`, `src/app/api/auth/[...path]/route.ts`; test `tests/server/security/rate.test.ts`.

**Interfaces:** Produces `hit(exec: Exec, key: string, limit: number, windowSeconds: number): Promise<boolean>` (true = allowed; records the hit only when allowed) and `LIMITS = { otpEmail: [5, 3600], otpIp: [20, 3600], upload: [30, 3600] }`.

- [ ] Migration: `CREATE TABLE rate_hits (key text NOT NULL, at timestamptz NOT NULL DEFAULT now()); CREATE INDEX rate_hits_key_at ON rate_hits (key, at);` Old rows deleted inside `hit` (`at < now() - interval '1 day'`, 1 in 50 calls).
- [ ] Test: 5 hits on `otp:a@x` allowed, 6th refused; a different key still allowed; hits older than the window do not count.
- [ ] Run, fail; implement; pass.
- [ ] Upload sign: `upload:<user.id>` before `signUpload`; refused → 429 `{ ok: false, error: "Too many uploads in the last hour. Try again later." }`.
- [ ] Auth POST whose path ends `email-otp/send-verification-otp`: read `email` from a cloned body; check `otp-ip:<x-forwarded-for first>` and `otp:<email lowercased>`; refused → 429 `{ message: "Too many codes asked for. Wait an hour, then try again." }`. Sign-in form already shows `error.message`.
- [ ] Commit `feat: rate limits on sign-in codes and uploads`.

### Task 3: Staff idle timeout

**Files:** Create `src/domain/auth/idle.ts`; modify `src/proxy.ts`, `src/app/sign-in/page.tsx` (notice); test `tests/domain/auth/idle.test.ts`.

**Interfaces:** Produces `IDLE_MS = 8 * 3600_000`, `idleExpired(lastSeen: string | undefined, now: number): boolean` (missing or unparsable → false).

- [ ] Test: 7 h 59 m → false, 8 h 1 m → true, undefined → false, "abc" → false.
- [ ] Run, fail; implement; pass.
- [ ] Proxy: for paths under `/staff`, if `idleExpired(cookie vd_seen)` redirect to `/sign-out?next=/sign-in?idle=1`; otherwise run the auth middleware and set `vd_seen=<now>` (httpOnly, secure, sameSite lax, path /staff, 8 h maxAge) on its response. Student paths untouched.
- [ ] Sign-in shows "You were signed out after 8 hours without activity." when `idle=1`.
- [ ] Commit `feat: staff sessions end after 8 hours idle`.

### Task 4: Installable PWA

**Files:** Create `src/app/manifest.ts`, `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`, `public/sw.js`, `public/offline.html`, `src/components/shell/ServiceWorker.tsx`; modify `src/app/layout.tsx`; test `tests/app/manifest.test.ts`.

- [ ] Test the manifest values from Global Constraints and that the maskable icon has `purpose: "maskable"`.
- [ ] Fail; implement; pass. Icons generated with sharp from `public/brand` crest on `#213769`.
- [ ] `sw.js`: network-first for navigations, falling back to cached `/offline.html`; never caches `/api/` or signed storage URLs. Registered in production only. Proxy matcher excludes `sw.js|offline.html|icons/|manifest.webmanifest`.
- [ ] Commit `feat: installable app with an offline page`.

### Task 5: Error monitoring without personal data

**Files:** Create `src/domain/monitoring/scrub.ts`, `instrumentation.ts`, `instrumentation-client.ts`; test `tests/domain/monitoring/scrub.test.ts`.

**Interfaces:** Produces `scrubText(s: string): string` (emails → `[email]`, passport-like `[A-Z]{1,2}\d{6,8}` → `[number]`, `CU/\d{4}/\d+` → `[student]`) and `scrubEvent<T>(event: T): T` (drops `user`, `request.cookies`, `request.data`, request headers except user-agent; scrubs message, exception values, breadcrumb messages).

- [ ] Test each pattern and that `user` and cookies are gone.
- [ ] Fail; implement; pass.
- [ ] `@sentry/nextjs` init only when `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` set, `sendDefaultPii: false`, `beforeSend: scrubEvent`, `beforeBreadcrumb` scrubs; `onRequestError` exported from instrumentation.
- [ ] Commit `feat: error monitoring that strips personal data`.

### Task 6: Acceptance and accessibility checks

**Files:** Create `tests/acceptance/prd-flows.test.ts`, `tests/e2e/a11y.spec.ts`, `tests/e2e/slow-network.spec.ts`.

- [ ] PRD flow 2: reject the oldest photo with "blurry" → a `doc_rejected` email queued to the student, checklist item `rejected` with "blurry" text.
- [ ] PRD flow 3: expiry 2026-12-31 → on 2026-12-10 "21 days left" urgent; on 2026-12-31 "Expires today"; on 2027-01-01 "Expired 1 day ago", penalty USD 20.
- [ ] PRD flow 5: student B's `documentUrl` for A's document refused; a staff view writes `document.view`.
- [ ] Flow 1 (phone compression) stays covered by the quality unit tests and the manual pilot pass; flow 4 (daily reminders) is Phase 2.
- [ ] axe (WCAG 2.1 AA tags) on `/` and `/sign-in`, desktop and mobile: zero violations.
- [ ] Slow network (chromium CDP, 400 kbps down, 400 ms latency): landing's `h1` visible within 8 s.
- [ ] Commit `test: PRD acceptance flows, axe and slow network`.

### Task 7: CI and release

**Files:** Create `.github/workflows/ci.yml`; modify `.env.example`, `docs/` deploy notes in README.

- [ ] CI on push and PR: `npm ci`, lint, typecheck, vitest, then Playwright (installs chromium) with axe.
- [ ] `.env.example` gains `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`.
- [ ] Full local run: vitest, eslint, typecheck, build, Playwright.
- [ ] Apply `0002_rate_hits.sql` to dev; ask the user before applying it to production; then the user pushes to deploy.
- [ ] Commit `ci: lint, types, tests and browser checks on every push`.
