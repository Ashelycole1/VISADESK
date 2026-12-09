# Visa Desk Plan 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deployable Next.js app where students and staff sign in with an email code, land in the correct Cavendish-branded shell for their role, and every pass's validity is computed correctly from the full database schema.

**Architecture:** Next.js App Router at the repo root, next to the existing docs. Plain SQL migration files are the single source of truth for the schema; tests run the same files against PGlite in-process. Drizzle gives typed queries over that schema. The pass rules exist twice, as a pure TypeScript module and as the `student_status` SQL view, and both are tested against the same PRD acceptance dates. Neon Auth (managed Better Auth) handles email codes, and the app adds its own `users` row, role and domain check on every request.

**Tech Stack:** Next.js 15 (App Router, TypeScript, strict), Tailwind CSS v4, Drizzle ORM + `@neondatabase/serverless`, `@neon/auth`, Neon CLI (`neon.ts`), Vitest + Testing Library + `@electric-sql/pglite`, Playwright, `world-countries`, `i18n-iso-countries`.

**Spec:** `docs/PRD.md` v1.1, `docs/TECHNICAL-DESIGN.md` v1.1 (sections 2–4, 6, 6.1, 7, 12–14), `docs/DESIGN.md`, `docs/prototype/index.html`. Roadmap: `docs/superpowers/plans/2026-12-10-visadesk-roadmap.md`.

## Global Constraints

- Neon region `aws-eu-central-1`; Vercel function region `fra1`.
- Time zone for every date rule: `Africa/Kampala`. A pass is valid through its expiry day; overstay day 1 is the next day.
- Validity bands: `expired` d < 0; `urgent` 0 ≤ d ≤ 30; `watch` 31 ≤ d ≤ 90; `valid` d > 90; `no_record` when there is no current pass.
- Overstay penalty: USD 20 per day (setting `penalty_usd_per_day`). Fee: USD 100 (`fee_usd`). Fee-exempt: KE, TZ, RW, BI, SS. Uganda (UG) is not selectable.
- Roles: `student`, `officer`, `admin`, `auditor`. Staff accounts are never self-created; `admin` is the system admin (and the Dean), who adds staff, sets roles and helps students whose sign-in or registration failed.
- The university uses Google Workspace for students and staff (confirmed 10 Dec 2026): "Continue with Google" is the main sign-in, and the email code is the backup. The domain check applies to both.
- Allowed sign-in domains (setting `allowed_domains`): default `["cavendish.ac.ug"]`; subdomains of a listed domain are allowed.
- Colours, type, radii and copy rules come from `docs/DESIGN.md` frontmatter. White surfaces, navy `#213769` shell, Montserrat 700 headings, Roboto body, tabular figures, sentence case, crest on navy only, no emoji icons (Lucide SVG).
- Text contrast ≥ 4.5:1, visible 2px focus ring `#3E63C7`, status always shown in words as well as colour (WCAG 2.2 AA).
- Dates in tables `DD/MM/YYYY`, in prose `10 Dec 2026`. Money `USD 3,120`.
- Never write passport numbers, image bytes or tokens into logs or the audit `meta`.
- Do not commit `.env*` files. End commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **The Kampala midnight edge:** at 22:30 UTC on 30 Dec 2026 it is already 31 Dec in Kampala, so a pass expiring 31/12/2026 must read "Expires today", not "1 day left". Test in Task 2.
2. **Look-alike email domains:** `x@evilcavendish.ac.ug` or `x@cavendish.ac.ug.attacker.com` must be refused, while `x@students.cavendish.ac.ug` and an upper-case `X@CAVENDISH.AC.UG` are accepted. Test in Task 6.
3. **A signed-in account with no `users` row or an inactive role** (for example a staff member an admin turned off) must be signed out, not shown an empty shell. Test in Task 6.
4. **Two "current" passes or two open cases for one student** from a double-submitted form must be refused by the database, not silently kept. Test in Task 3.
5. **Editing or deleting audit history** must fail even for the app's own database role. Test in Task 3.

---

## File Structure

Layered layout: dependencies point downward only (`app` → `components` → `server` → `domain` / `db`). `domain` imports nothing from the other layers.

```
src/
  app/                          PRESENTATION: routes (no business rules here)
    layout.tsx  globals.css     fonts, Cavendish tokens (from docs/DESIGN.md)
    page.tsx                    redirects by role
    sign-in/page.tsx            Google and email-code sign-in
    api/auth/[...path]/route.ts Neon Auth handler
    staff/layout.tsx  page.tsx  staff shell (requireRole officer|admin|auditor)
    staff/admin/                people and roles, sign-in problems (Task 9)
    student/layout.tsx page.tsx student shell (requireRole student)
  components/                   PRESENTATION: UI building blocks
    shell/Sidebar.tsx TopBar.tsx StudentHeader.tsx TabBar.tsx
    status/StatusTag.tsx
  server/                       APPLICATION: use cases with side effects
    auth/domains.ts             isAllowedEmail()
    auth/session.ts             getSession(), resolveAppUser(), requireUser(), requireRole()
    auth/route.ts               homeFor(), canAccess()
    audit/audit.ts              audit()
    admin/staff.ts              createStaff(), setRole(), setActive(), verifyStudent(), signInProblems()
  domain/                       DOMAIN: pure rules, no I/O
    status/rules.ts             kampalaToday(), daysBetween(), passStatus(), validityLabel()
  db/                           DATA: schema and access
    migrations/0001_init.sql    schema, view, triggers
    migrate.ts  schema.ts  client.ts  seed.ts
  proxy.ts                      sends anonymous users to /sign-in (Next 16 "proxy", formerly middleware)
public/brand/                   cuu-logo.svg, cuu-crest.svg
scripts/                        db.ts (migrate, seed), create-staff.ts
tests/                          mirrors src/: domain/, db/, server/, components/, e2e/
  db/harness.ts                 fresh PGlite database with migrations applied
docs/                           PRD, technical design, DESIGN.md, PRODUCT.md, prototype, plans
neon.ts  .env.example  vitest.config.ts  playwright.config.ts
```

Tests live under `tests/<layer>/...`: `tests/domain/status/rules.test.ts`, `tests/db/...`, `tests/server/auth/...`, `tests/server/audit/...`, `tests/server/admin/...`, `tests/components/...`.

---

### Task 1: Scaffold the app with Cavendish tokens

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `.env.example`, `.gitignore`
- Create: `public/brand/cuu-logo.svg`, `public/brand/cuu-crest.svg` (copy from `docs/prototype/assets/`)
- Test: `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: CSS custom properties on `:root`, named exactly as the `docs/DESIGN.md` colour keys (`--navy`, `--navy-hover`, `--navy-deep`, `--navy-50`, `--navy-100`, `--silver`, `--silver-pale`, `--surface`, `--ink`, `--ink-2`, `--muted`, `--line`, `--line-2`, `--focus`, `--red`, `--red-bg`, `--amber`, `--amber-dot`, `--amber-bg`, `--green`, `--green-bg`, `--blue`, `--blue-bg`, `--grey`, `--grey-bg`), exposed to Tailwind via `@theme` as `bg-navy`, `text-ink` and so on. Fonts are on `--font-display` (Montserrat) and `--font-body` (Roboto).
- Produces npm scripts: `dev`, `build`, `test` (vitest run), `test:e2e` (playwright), `db:migrate`, `db:seed`, `lint`, `typecheck`.

- [ ] **Step 1:** Run `npx create-next-app@latest . --ts --tailwind --app --eslint --no-src-dir --import-alias "@/*" --use-npm` in the repo root. It must not touch `docs/PRD.md`, `docs/DESIGN.md`, `docs/TECHNICAL-DESIGN.md`, `docs/brand-ui.md`, `docs/PRODUCT.md`, `docs/prototype/` or `.impeccable/`. Run `git status` afterwards to confirm only new files appear.
- [ ] **Step 2:** Install the test tooling: `npm i -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test @electric-sql/pglite tsx`, then `npx playwright install chromium`.
- [ ] **Step 3: Write the failing smoke test** in `tests/e2e/smoke.spec.ts`:

```ts
test("sign-in page is branded and accessible", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page).toHaveTitle("Sign in · Visa Desk");
  await expect(page.getByRole("img", { name: "Cavendish University Uganda" })).toBeVisible();
  const bg = await page.locator("[data-testid=brand-panel]").evaluate(e => getComputedStyle(e).backgroundColor);
  expect(bg).toBe("rgb(33, 55, 105)"); // #213769
});
```

- [ ] **Step 4:** Run `npm run test:e2e`. Expected: FAIL (no `/sign-in` route).
- [ ] **Step 5:** Fill in the app files:
  - `src/app/globals.css`: every `docs/DESIGN.md` colour token as `--name` on `:root`, plus `font-feature-settings: "tnum" 1` on `body`, a `::selection` colour of `--navy-100`, and a `:focus-visible` outline of `2px solid var(--focus)` with a 2px offset.
  - `src/app/layout.tsx`: `next/font/google` with `Montserrat({ weight: "700", variable: "--font-display", display: "swap" })` and `Roboto({ weight: ["400","500","700"], variable: "--font-body", display: "swap" })`; `lang="en-UG"`.
  - `src/app/sign-in/page.tsx`: a static page whose `<aside data-testid="brand-panel">` is `bg-navy` and shows `/brand/cuu-logo.svg` with alt "Cavendish University Uganda"; metadata title "Sign in · Visa Desk". Task 6 fills in the form.
- [ ] **Step 6:** Run `npm run test:e2e && npm run build && npm run typecheck`. Expected: all pass.
- [ ] **Step 7: Commit:** `git add -A ':!*.env*' && git commit -m "feat: scaffold Next.js app with Cavendish tokens"`

---

### Task 2: Pass rules (pure TypeScript)

**Files:**
- Create: `src/domain/status/rules.ts`
- Test: `tests/domain/status/rules.test.ts`

**Interfaces:**
- Produces:
  - `type Validity = "no_record" | "valid" | "watch" | "urgent" | "expired"`
  - `kampalaToday(now?: Date): string`: returns an ISO date `YYYY-MM-DD` in Africa/Kampala.
  - `daysBetween(from: string, to: string): number`: the number of whole days from `from` to `to`.
  - `passStatus(expiry: string | null, today: string, penaltyPerDay = 20): { validity: Validity; daysLeft: number | null; overstayDays: number; penaltyUsd: number }`
  - `validityLabel(s: ReturnType<typeof passStatus>): string`

- [ ] **Step 1: Write the failing tests.** These use the PRD section 10 acceptance dates.

```ts
expect(passStatus("2026-12-31", "2026-12-10")).toEqual({ validity: "urgent", daysLeft: 21, overstayDays: 0, penaltyUsd: 0 });
expect(validityLabel(passStatus("2026-12-31", "2026-12-10"))).toBe("21 days left");
expect(validityLabel(passStatus("2026-12-31", "2026-12-31"))).toBe("Expires today");
expect(passStatus("2026-12-31", "2027-01-01")).toMatchObject({ validity: "expired", overstayDays: 1, penaltyUsd: 20 });
expect(validityLabel(passStatus("2026-12-31", "2027-01-01"))).toBe("Expired 1 day ago");
expect(validityLabel(passStatus("2026-12-31", "2027-01-03"))).toBe("Expired 3 days ago");
// band edges
expect(passStatus("2027-01-09", "2026-12-10").validity).toBe("urgent");  // d = 30
expect(passStatus("2027-01-10", "2026-12-10").validity).toBe("watch");   // d = 31
expect(passStatus("2027-03-10", "2026-12-10").validity).toBe("watch");   // d = 90
expect(passStatus("2027-03-11", "2026-12-10").validity).toBe("valid");   // d = 91
expect(validityLabel(passStatus("2027-02-01", "2026-12-10"))).toBe("Expires in 53 days");
expect(passStatus(null, "2026-12-10")).toEqual({ validity: "no_record", daysLeft: null, overstayDays: 0, penaltyUsd: 0 });
expect(validityLabel(passStatus(null, "2026-12-10"))).toBe("No pass recorded");
// leap year and Kampala midnight (Review Focus 1)
expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
expect(kampalaToday(new Date("2026-12-30T22:30:00Z"))).toBe("2026-12-31");
expect(kampalaToday(new Date("2026-12-30T20:59:00Z"))).toBe("2026-12-30");
```

- [ ] **Step 2:** Run `npx vitest run tests/domain`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement `src/domain/status/rules.ts`. `kampalaToday` uses `Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala" })`. `daysBetween` parses both dates as UTC midnight and divides the difference by 86 400 000. `validityLabel` returns `"Valid"` for the valid band.
- [ ] **Step 4:** Run `npx vitest run tests/domain`. Expected: PASS.
- [ ] **Step 5: Commit:** `git commit -m "feat: pass validity rules in Kampala time"`

---

### Task 3: Database schema, live status view and the PGlite harness

**Files:**
- Create: `src/db/migrations/0001_init.sql`, `src/db/migrate.ts`, `src/db/schema.ts`, `tests/db/harness.ts`
- Test: `tests/db/schema.test.ts`

**Interfaces:**
- Produces: `migrate(exec: (sql: string) => Promise<unknown>, dir?: string): Promise<string[]>`. It applies the `*.sql` files in name order that are not yet listed in `schema_migrations(name text primary key, applied_at timestamptz)`, and returns the names it applied.
- Produces: `freshDb(): Promise<PGlite>` in `tests/db/harness.ts`, with extensions `pg_trgm` and `citext` loaded and every migration applied.
- Produces: SQL function `app_today() returns date`: `current_setting('app.today', true)` when set and non-empty, otherwise `(now() AT TIME ZONE 'Africa/Kampala')::date`. Tests set `app.today`; app code never does.
- Produces: the view `student_status` as in docs/TECHNICAL-DESIGN.md section 6.1, with `CROSS JOIN today` reading `app_today()`.
- Produces: Drizzle tables in `src/db/schema.ts` named in camelCase after the SQL tables (`countries`, `users`, `students`, `passRecords`, `renewalCases`, `documentTypes`, `documents`, `remindersLog`, `emailOutbox`, `notes`, `auditLog`, `settings`) and `studentStatus` as a `pgView(...).existing()`.

- [ ] **Step 1: Write the failing tests** in `tests/db/schema.test.ts`. Each test gets its own `freshDb()`. Insert one country (`KE`), one student and the passes the test needs.

```ts
test("status view matches PRD acceptance flow 3", async () => {
  await db.exec("SET app.today = '2026-12-10'");
  expect(await row("select validity, days_left from student_status")).toEqual({ validity: "urgent", days_left: 21 });
  await db.exec("SET app.today = '2027-01-01'");
  expect(await row("select validity, overstay_days from student_status")).toEqual({ validity: "expired", overstay_days: 1 });
});
test("student without a pass is no_record", ...);                    // validity 'no_record'
test("passport_warning when passport ends within 6 months after pass", ...); // pass 2027-01-01, passport 2027-05-01 → true; passport 2027-08-01 → false
test("only one current pass per student", ...);       // second insert with is_current=true rejects: /one_current_pass/
test("only one open case per student", ...);          // second 'documents_pending' rejects: /one_open_case/
test("one live document per slot even when case_id is null", ...); // second 'uploaded' row, same student/doc_type/page, null case → rejects /one_live_doc/; a 'superseded' row is allowed
test("audit_log cannot be updated or deleted", ...);  // UPDATE and DELETE both reject: /audit_log is append-only/
test("migrate is idempotent", ...);                   // second migrate() returns []
```

- [ ] **Step 2:** Run `npx vitest run tests/db`. Expected: FAIL.
- [ ] **Step 3:** Write `0001_init.sql` from docs/TECHNICAL-DESIGN.md section 6, with these changes:
  - Add `app_today()` and use it in the `student_status` view.
  - Replace the bare `REVOKE ... FROM app_user` with a `DO` block that runs only when the role `app_user` exists, and in that case grants it `SELECT, INSERT, UPDATE, DELETE` on all tables except `audit_log`, which gets `SELECT, INSERT` only.
  - Add a `BEFORE UPDATE OR DELETE` trigger on `audit_log` that raises `'audit_log is append-only'`. The trigger covers every role, including the owner.
  - Add `updated_at` maintenance on `students` with a trigger.
- [ ] **Step 4:** Write `migrate.ts` and `harness.ts`. `harness.ts` imports `pg_trgm` and `citext` from `@electric-sql/pglite/contrib/*`.
- [ ] **Step 5:** Write `schema.ts`, mirroring the SQL columns one for one (Drizzle is never used to generate migrations).
- [ ] **Step 6:** Run `npx vitest run tests/db && npm run typecheck`. Expected: PASS.
- [ ] **Step 7: Commit:** `git commit -m "feat: database schema, live status view, append-only audit"`

---

### Task 4: Seed countries, document types and settings

**Files:**
- Create: `src/db/seed.ts`
- Test: `tests/db/seed.test.ts`

**Interfaces:**
- Consumes: `freshDb()` from Task 3.
- Produces: `seed(exec: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>): Promise<void>`. It is idempotent (`ON CONFLICT DO NOTHING`, except settings keep the existing value).
- Produces: `searchCountries(q: string, exec): Promise<{ code: string; name: string; demonym: string | null; fee_exempt: boolean }[]>`. It matches the code exactly, or the name or demonym by case-insensitive prefix first and trigram similarity second; it excludes rows with `selectable = false`; at most 10 results.

- [ ] **Step 1: Write the failing tests:**

```ts
expect(await count("countries")).toBe(249);
expect(await row("select selectable from countries where code='UG'")).toEqual({ selectable: false });
expect(await col("select code from countries where fee_exempt order by code")).toEqual(["BI","KE","RW","SS","TZ"]);
for (const q of ["ken", "Kenyan", "KE"]) expect((await searchCountries(q, exec))[0].code).toBe("KE");
expect((await searchCountries("uga", exec)).map(c => c.code)).not.toContain("UG");
expect(await col("select code from document_types order by sort_order")).toEqual(
  ["visa_page","passport_data","student_id","proof_of_registration","admission_letter","fees_statement","exam_results"]);
expect(await row("select pages from document_types where code='admission_letter'")).toEqual({ pages: 2 });
expect(await row("select applies_to from document_types where code='exam_results'")).toEqual({ applies_to: "continuing" });
expect(await settingsObject()).toMatchObject({ reminder_days: [90,60,30,14,7,0], overdue_every_days: 7, fee_usd: 100,
  penalty_usd_per_day: 20, allowed_domains: ["cavendish.ac.ug"], email_daily_cap: 100, reply_to: "dos@cavendish.ac.ug", retention_months: 12 });
await seed(exec); expect(await count("countries")).toBe(249); // idempotent
```

- [ ] **Step 2:** Run `npx vitest run tests/db/seed.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the seed. Countries are the `i18n-iso-countries` alpha-2 list (249 codes), joined to `world-countries` on `cca2` for the English demonym (`demonyms.eng.m`) and `region`. Document labels and hints follow PRD section 5: for example `proof_of_registration` is "Proof of Registration" with hint "Current semester, stamped by the Registrar". The `db:seed` script runs `seed` against `DATABASE_URL`.
- [ ] **Step 4:** Run `npx vitest run tests/db`. Expected: PASS.
- [ ] **Step 5: Commit:** `git commit -m "feat: seed all 249 countries, document types and settings"`

---

### Task 5: Provision Neon and connect

**Files:**
- Create: `neon.ts`, `src/db/client.ts`, `scripts/db.ts` (the `db:migrate` and `db:seed` entry points)
- Modify: `.env.example`
- Test: `tests/db/live.test.ts`, skipped unless `DATABASE_URL` is set

**Interfaces:**
- Produces: `db` (a Drizzle instance over `@neondatabase/serverless`) and `sql` (a tagged template) from `src/db/client.ts`. They throw at import time if `DATABASE_URL` is missing.
- Produces `.env.example` with the keys: `DATABASE_URL`, `DATABASE_URL_OWNER`, `NEON_AUTH_BASE_URL`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM_NAME`, `MAIL_FROM_ADDRESS`, `MAIL_REPLY_TO`, `EMAIL_DAILY_CAP`, `CRON_SECRET`.

- [ ] **Step 1:** Write `neon.ts` exactly as in docs/TECHNICAL-DESIGN.md section 3.1 (`auth: true`, `buckets: { documents: {} }`). Then run `neon link` (project region `aws-eu-central-1`), `neon checkout dev`, `neon deploy` and `neon env pull`. Confirm `.env.local` exists and is ignored by git (`git check-ignore .env.local`).
- [ ] **Step 2:** On the `dev` branch, create the database role `app_user` (`neon roles create --name app_user`). Put its connection string in `DATABASE_URL` and the owner's in `DATABASE_URL_OWNER`. Migrations and seeds use the owner; the app uses `app_user`.
- [ ] **Step 3: Write the live test.** As `app_user`: `select count(*) from countries` is 249; `select validity from student_status limit 1` runs without error; `delete from audit_log` is rejected.
- [ ] **Step 4:** Run `npm run db:migrate && npm run db:seed && npx vitest run tests/db/live.test.ts`. Expected: migrations applied, seed done, the live test passes.
- [ ] **Step 5: Commit:** `git add neon.ts src/db/client.ts scripts/db.ts .env.example tests/db/live.test.ts && git commit -m "feat: Neon provisioning and database client"`

---

### Task 6: Email-code sign-in, app users and roles

**Files:**
- Create: `src/server/auth/domains.ts`, `src/server/auth/session.ts`, `src/server/auth/route.ts`, `src/app/api/auth/[...path]/route.ts`, `src/proxy.ts`, `scripts/create-staff.ts`
- Modify: `src/app/sign-in/page.tsx`, `src/app/page.tsx`
- Test: `tests/server/auth/domains.test.ts`, `tests/server/auth/session.test.ts`, `tests/server/auth/route.test.ts`

**Interfaces:**
- Consumes: `db`, `users`, `students`, `settings` (Tasks 3 and 5). Sign-in auditing is added by Task 7.
- Produces:
  - `isAllowedEmail(email: string, domains: string[]): boolean`
  - `type Role = "student" | "officer" | "admin" | "auditor"`
  - `type AppUser = { id: string; email: string; name: string; role: Role }`
  - `getSession(): Promise<{ authUserId: string; email: string; name: string } | null>`: the only file that imports `@neon/auth` server APIs.
  - `resolveAppUser(s: { authUserId: string; email: string; name: string }, deps): Promise<AppUser | { refuse: "domain" | "inactive" }>`
  - `requireUser(): Promise<AppUser>`: redirects to `/sign-in` when there is no session, and signs out and redirects to `/sign-in?error=domain|inactive` when the user is refused.
  - `requireRole(...roles: Role[]): Promise<AppUser>`: redirects to `homeFor(user.role)` when the role does not match.
  - `homeFor(role: Role): "/student" | "/staff"`
  - `canAccess(role: Role, path: string): boolean`

- [ ] **Step 1: Write the failing tests:**

```ts
// domains (Review Focus 2)
expect(isAllowedEmail("a@cavendish.ac.ug", ["cavendish.ac.ug"])).toBe(true);
expect(isAllowedEmail("A@CAVENDISH.AC.UG", ["cavendish.ac.ug"])).toBe(true);
expect(isAllowedEmail("a@students.cavendish.ac.ug", ["cavendish.ac.ug"])).toBe(true);
expect(isAllowedEmail("a@evilcavendish.ac.ug", ["cavendish.ac.ug"])).toBe(false);
expect(isAllowedEmail("a@cavendish.ac.ug.attacker.com", ["cavendish.ac.ug"])).toBe(false);
expect(isAllowedEmail("not-an-email", ["cavendish.ac.ug"])).toBe(false);
// resolveAppUser, against freshDb() (Review Focus 3)
// unknown allowed email → creates users row role 'student', returns it
// unknown gmail.com email → { refuse: "domain" }, no row created
// existing officer row → returns role 'officer' (staff are matched by email; auth_user_id is filled on first sign-in)
// existing row with is_active=false → { refuse: "inactive" }
// routing
expect(homeFor("officer")).toBe("/staff"); expect(homeFor("student")).toBe("/student");
expect(canAccess("student", "/staff/queue")).toBe(false);
expect(canAccess("auditor", "/staff")).toBe(true);
expect(canAccess("officer", "/student")).toBe(false);
```

- [ ] **Step 2:** Run `npx vitest run tests/server/auth`. Expected: FAIL.
- [ ] **Step 3:** Every refusal also writes an `auth.refused` audit row (`meta: { email, reason }`) once Task 7 lands, so the system admin can see who failed and why (Task 9). Implement `domains.ts` (lower-case the address, take the part after the last `@`, and allow it when it equals a listed domain or ends with `"." + domain`), `route.ts` and `resolveAppUser`. Staff rows are pre-created by `scripts/create-staff.ts`, with arguments `--email --name --role officer|admin|auditor` that are validated with `isAllowedEmail`.
- [ ] **Step 4:** Wire up Neon Auth by following the `neon-auth` skill's `references/managed-auth.md` for Next.js: the catch-all handler, the client, and session reading in `getSession()`.
  - The sign-in page puts "Continue with Google" (`signIn.social({ provider: "google" })`) first, then "Or get a code by email" (`emailOtp.sendVerificationOtp`, then `signIn.emailOtp`). Google needs the university's own OAuth client in production (`neon neon-auth oauth-provider add`); shared development credentials are fine on `dev`.
  - Copy: label "University email", button "Send me a code", then "Enter the 6-digit code we sent to {email}".
  - Error messages, in plain words: `domain` → "Use your Cavendish university email."; `inactive` → "Your account is switched off. Contact the Dean of Students office."
  - `src/proxy.ts` only checks that a session cookie exists and sends anonymous users to `/sign-in`. Role checks stay in server code (`requireRole`).
  - Add `http://localhost:3000` and the preview origin as trusted domains (`neon neon-auth domain add`).
- [ ] **Step 5:** Run `npx vitest run tests/server/auth && npm run typecheck`. Expected: PASS.
- [ ] **Step 6: Manual check:** `npm run dev`, sign in with a `cavendish.ac.ug` address and the code from Neon's development sender, and land on `/student`. A `gmail.com` address shows the domain message. A staff account created by `scripts/create-staff.ts` lands on `/staff`.
- [ ] **Step 7: Commit:** `git commit -m "feat: email-code sign-in with domain allow-list and roles"`

---

### Task 7: Audit log writer and sign-in audit

**Files:**
- Create: `src/server/audit/audit.ts`
- Modify: `src/server/auth/session.ts` (call `audit` when a session is first resolved for a staff user in this sign-in)
- Test: `tests/server/audit/audit.test.ts`

**Interfaces:**
- Produces: `audit(e: { actorId: string | null; action: string; entity?: string; entityId?: string; meta?: Record<string, unknown>; ip?: string }, exec?): Promise<void>`. Actions use `noun.verb` names (`auth.signin`, `document.view`, `pass.edit` and so on).

- [ ] **Step 1: Write the failing tests:**
  - An entry is stored with every field.
  - `meta` containing a key named `passport_number`, `passportNumber`, `token` or `image` throws `"audit meta must not contain sensitive fields"`.
  - A staff sign-in writes exactly one `auth.signin` row per new session id; a student sign-in writes none (staff sign-ins only, per docs/TECHNICAL-DESIGN.md section 4).
- [ ] **Step 2:** Run `npx vitest run tests/server/audit`. Expected: FAIL.
- [ ] **Step 3:** Implement `audit()`. Record the session id in `meta.session` so a sign-in is logged once per session, not once per request.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all suites PASS.
- [ ] **Step 5: Commit:** `git commit -m "feat: append-only audit writer and staff sign-in audit"`

---

### Task 8: Staff and student shells

**Files:**
- Create: `src/components/shell/Sidebar.tsx`, `src/components/shell/TopBar.tsx`, `src/components/shell/StudentHeader.tsx`, `src/components/shell/TabBar.tsx`, `src/components/status/StatusTag.tsx`, `src/app/staff/layout.tsx`, `src/app/staff/page.tsx`, `src/app/student/layout.tsx`, `src/app/student/page.tsx`
- Test: `tests/components/shell.test.tsx`, `tests/components/status-tag.test.tsx`

**Interfaces:**
- Consumes: `requireRole`, `AppUser` (Task 6); `passStatus`, `validityLabel`, `Validity` (Task 2).
- Produces:
  - `<StatusTag status={ReturnType<typeof passStatus>} />`: a 22px tag with a dot and `validityLabel` text, coloured per the `docs/DESIGN.md` status pairs (`expired` red, `urgent` and `watch` amber, `valid` green, `no_record` grey).
  - `<Sidebar user={AppUser} counts={{ queue?: number; review?: number }} />`: collapsible to 72px; the state is saved in `localStorage["vd-side"]`; the `[` key toggles it; in the collapsed state every link carries an `aria-label`.
  - `<StudentHeader user={AppUser} title={string} />`: the avatar button labelled "Profile and settings" links to `/student/profile` (that screen comes in Plan 2).
  - `<TabBar />`: Home, Documents, Messages, Help.

- [ ] **Step 1: Write the failing tests:**

```ts
// StatusTag
render(<StatusTag status={passStatus("2026-12-31","2027-01-01")} />);
expect(screen.getByText("Expired 1 day ago")).toHaveClass("tag-red");
// Sidebar
render(<Sidebar user={officer} counts={{ queue: 23, review: 19 }} />);
await user.click(screen.getByRole("button", { name: "Collapse menu" }));
expect(localStorage.getItem("vd-side")).toBe("1");
expect(screen.getByRole("link", { name: "Triage queue, 23 waiting" })).toBeInTheDocument();
expect(screen.getByRole("button", { name: "Expand menu" })).toHaveAttribute("aria-expanded", "false");
// StudentHeader
expect(screen.getByRole("link", { name: "Profile and settings" })).toHaveAttribute("href", "/student/profile");
```

- [ ] **Step 2:** Run `npx vitest run tests/components`. Expected: FAIL.
- [ ] **Step 3:** Build the components by porting markup and CSS from `docs/prototype/index.html` (`.side`, `.nav`, `.top`, `.s-top`, `.tabbar`, `.tag`) into Tailwind classes over the Task 1 tokens. Use Lucide icons from `lucide-react`, matching the prototype's symbols. Then fill in the pages:
  - `src/app/staff/layout.tsx` calls `requireRole("officer","admin","auditor")`. `src/app/staff/page.tsx` shows "Good morning, {first name}" and the sentence "Your workspace is being set up." The overview arrives in Plan 5.
  - `src/app/student/layout.tsx` calls `requireRole("student")`. `src/app/student/page.tsx` shows "Hello, {first name}".
- [ ] **Step 4:** Run `npx vitest run && npm run test:e2e && npm run build`. Expected: PASS.
- [ ] **Step 5: Manual check at 1440 and 390 px wide** against `docs/prototype/index.html`:
  - Navy sidebar with the crest lockup.
  - Collapse to the icon rail, with red count badges.
  - The student's navy header with the avatar.
  - Focus rings visible when moving through with the keyboard.

  Then run `"C:/Users/ashel/.claude/skills/impeccable/scripts/impeccable" detect --json app components` and expect `[]`.
- [ ] **Step 6: Commit:** `git commit -m "feat: Cavendish staff and student shells"`

---

### Task 9: System admin console (staff accounts and sign-in problems)

**Files:**
- Create: `src/server/admin/staff.ts`, `src/app/staff/admin/people/page.tsx`, `src/app/staff/admin/people/actions.ts`, `src/app/staff/admin/sign-in-problems/page.tsx`
- Modify: `src/components/shell/Sidebar.tsx` (adds "People and roles" and "Sign-in problems" for `admin` only), `scripts/create-staff.ts` (calls `createStaff` with a bootstrap actor; used only to make the first admin)
- Test: `tests/server/admin/staff.test.ts`

**Interfaces:**
- Consumes: `requireRole`, `isAllowedEmail`, `Role`, `AppUser` (Task 6); `audit()` (Task 7); `freshDb()` (Task 3).
- Produces:
  - `createStaff(actor: AppUser, input: { email: string; name: string; role: "officer" | "admin" | "auditor" }, exec?): Promise<{ id: string }>`
  - `setRole(actor: AppUser, userId: string, role: Role, exec?): Promise<void>`
  - `setActive(actor: AppUser, userId: string, active: boolean, exec?): Promise<void>`
  - `verifyStudent(actor: AppUser, studentId: string, exec?): Promise<void>`
  - `signInProblems(exec?, days = 14): Promise<{ email: string; reason: "domain" | "inactive" | "awaiting_verification"; at: string; count: number }[]>`: refused sign-ins from `auth.refused` audit rows, plus students with `verification = 'pending'`, grouped by email, newest first.

- [ ] **Step 1: Write the failing tests:**
  - Only `admin` may call `createStaff`, `setRole`, `setActive` or `verifyStudent`; an officer gets `"Only a system admin can do this"`.
  - `createStaff` refuses an email outside the allowed domains (`"Use a Cavendish email address"`) and a duplicate email (`"That email already has an account"`).
  - An admin cannot switch off or demote their own account (`"You cannot remove your own admin access"`), so the office is never locked out.
  - Every change writes an audit row (`staff.create`, `staff.role`, `staff.active`, `student.verify`) with the old and new values in `meta`.
  - `signInProblems` returns one row with `count: 2` for an email refused twice for `domain`, and includes a pending student as `awaiting_verification`.
- [ ] **Step 2:** Run `npx vitest run tests/server/admin`. Expected: FAIL.
- [ ] **Step 3:** Implement `src/server/admin/staff.ts`, then the two pages, following `docs/DESIGN.md`.
  - **People and roles:** a staff table (name, email, role, status) with "Add a person", which opens a side panel with email, name and a plain-language role choice:
    - "Officer: reviews documents and passes"
    - "Admin: everything, including people and settings"
    - "Auditor: read-only reports and audit log"

    Each row has "Change role" and "Switch off" / "Switch on".
  - **Sign-in problems:** one row per email with a plain reason, when it happened, how many times, and one action:

    | Reason | Wording | Action |
    |---|---|---|
    | `domain` | "Used a personal email, not a Cavendish one" | none (the student must use the university account) |
    | `inactive` | "Account is switched off" | "Switch on" |
    | `awaiting_verification` | "Waiting for the office to confirm their student number" | "Confirm student" |
- [ ] **Step 4:** Run `npx vitest run && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit:** `git commit -m "feat: system admin console for staff and sign-in problems"`

---

**Done when:** `npm run test`, `npm run test:e2e`, `npm run build` and `npm run typecheck` all pass. A real `cavendish.ac.ug` address can sign in on the Neon `dev` branch and reach the right shell. The live database refuses to change audit history.
