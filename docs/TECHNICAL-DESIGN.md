# Design Document: Cavendish Visa Desk

**Version:** 1.1 | **Date:** 10 December 2026
**Related:** `PRD.md` (requirements), `brand-ui.md` (brand and UI), `prototype/index.html` (UI prototype)

---

## What changed in v1.1

| # | Change | Reason |
|---|---|---|
| 1 | Status split into **pass validity** (computed live in a SQL view) and **renewal case** (workflow table) | The v1.0 single status could not express "expired and under review"; a cached `computed_status` could also go stale if the cron failed |
| 2 | `reminders_log` unique key now includes a period number | `UNIQUE (visa_id, kind)` let the "weekly while expired" reminder send only once |
| 3 | Documents get versions, a `superseded` status, a page number and a SHA-256 hash | Re-uploads overwrote history; duplicates could not be detected |
| 4 | `countries.visa_exempt` renamed `fee_exempt`; Uganda not selectable | Exemption is from the fee, not from the pass |
| 5 | Passport number and expiry added | Needed for the passport validity warning |
| 6 | Email outbox table with priorities and a daily cap | Sign-in codes, events and reminders share one 100/day quota on the free plan |
| 7 | Neon specifics corrected: `@neon/auth` package, `neon.ts` config, Files SDK, region `aws-eu-central-1`, no MFA in managed auth | Checked against Neon docs, December 2026 |
| 8 | Architecture diagram fixed (Resend, not "university SMTP") | It contradicted section 8 |
| 9 | HEIC handling, blur and darkness checks specified; server verifies by decoding, not just magic bytes | v1.0 assumed every browser can decode HEIC |
| 10 | Cron schedule written in UTC (`0 3 * * *` = 06:00 EAT); catch-up rule for missed days | Vercel cron runs in UTC; a missed day must not send a burst |
| 11 | Brand implementation (tokens, fonts, email template, PWA manifest) | See `brand-ui.md` |

---

## 1. Summary

A Next.js web app (PWA) with a student portal and a staff dashboard, on **Neon**: Postgres for data, Neon Auth (managed Better Auth) for sign-in, and Neon Object Storage for private document images, all in one project in `aws-eu-central-1` (Frankfurt, the closest Neon region to Kampala that offers Object Storage). Images are **compressed in the browser**, uploaded straight to a private bucket with a short-lived signed link, verified on the server, and reviewed by staff. A daily job sends reminders; pass validity is computed live from dates, so it can never be stale.

## 2. Recommended Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | One codebase for the portal, staff dashboard and API |
| UI | Tailwind CSS + shadcn/ui (themed with Cavendish tokens) + TanStack Table + Recharts | Accessible primitives, data tables, charts |
| Fonts | `next/font` self-hosting Montserrat 700, Roboto 400/500/700, Roboto Mono 500 | University typefaces; no runtime call to Google |
| Database | **Neon Postgres** | Serverless Postgres, branching for staging and previews |
| ORM | **Drizzle ORM** with `@neondatabase/serverless` | Typed queries, simple migrations |
| Auth | **Neon Auth** (managed Better Auth) via `@neon/auth` | Users and sessions in the `neon_auth` schema of the same database. Email OTP for students and staff; Google or Microsoft sign-in for staff if the university uses them; Admin plugin for roles. **MFA is not available on managed Neon Auth yet** (on Neon's roadmap) |
| Image storage | **Neon Object Storage** (private bucket) via the **Files SDK** (`files-sdk/neon`) or the AWS S3 client with `forcePathStyle: true` | Branches with the database; standard S3 presigned URLs. Fallback: Cloudflare R2 (same code with the `files-sdk/r2` adapter) |
| Image processing | `browser-image-compression` + `heic2any` (lazy-loaded) on the client; `sharp` on the server | Compress before upload; convert HEIC where the browser cannot; verify by decoding on the server |
| Email | **Resend over SMTP** through Nodemailer, from `visaupdates@ashelycole.dev` for the pilot | Portable: moving to the university's SMTP later only changes environment variables |
| Email templates | React Email | Branded HTML plus a plain-text part from one source |
| PDF reports | `@react-pdf/renderer` | Printable reports with the university letterhead |
| Flags | `country-flag-icons` (SVG) | Windows does not render flag emoji |
| PWA | Serwist (`@serwist/next`) | Installable app, offline shell, upload retry |
| SMS/WhatsApp (Phase 3) | Africa's Talking | Strong Uganda coverage |
| Scheduler | **Vercel Cron**, daily | Daily reminders and digest; Inngest or Upstash QStash if retries and staggering are needed |
| Validation | Zod | Shared client/server schemas |
| Hosting | Vercel (Frankfurt function region `fra1`, next to the database) | Low latency between app and data |
| Monitoring | Sentry (no personal data in events) + Vercel logs + Neon branch logs | Error tracking |

## 3. Architecture

```
 Student / staff browser (PWA, installable)
   |  1. compress image on the phone (<= 1600 px, <= 400 KB JPEG, EXIF removed)
   |  2. ask for a signed upload link
   v
 Next.js on Vercel (fra1)  <------------------->  Neon Postgres (aws-eu-central-1)
   |  - Neon Auth session (@neon/auth)            app schema: students, passes, cases,
   |  - role guards on every query                documents, reminders, outbox, audit
   |  - route handlers / server actions           neon_auth schema: users, sessions
   |  - signed-link issuer
   |
   +--> Neon Object Storage (private bucket "documents": JPEG only)
   |       browser PUTs directly with a 60 s signed link; staff view with 5 min links
   |
   +--> Resend (SMTP) --> student and staff inboxes
   |       sender "Visa Updates" <visaupdates@ashelycole.dev>, Reply-To dos@cavendish.ac.ug
   |       also used by Neon Auth (custom SMTP) for sign-in codes
   |
 Vercel Cron "0 3 * * *" (UTC = 06:00 Africa/Kampala) --> GET /api/cron/daily
        - queue reminders whose threshold has been reached
        - drain the email outbox up to the daily cap
        - send the staff digest
```

### 3.1 Neon project configuration (`neon.ts`)

```ts
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,                      // managed Better Auth in the neon_auth schema
  buckets: {
    documents: {},                 // private by default; never public_read
  },
});
```

`neon deploy` provisions it on the linked branch, and `neon env pull` writes the `AWS_*` storage variables and the auth URL into `.env.local`. Every preview branch gets its own copy of the data, the users and the images, so tests never touch production.

Before enabling auth: add the production and preview origins as trusted domains (`neon neon-auth domain add https://visadesk.example`), and configure custom SMTP with the Resend credentials (Neon's shared sender is for development only).

## 4. Authentication and Roles

- **Students:** `emailOtp.sendVerificationOtp` then `signIn.emailOtp`. The sign-in form only accepts addresses on the allowed domains (setting `auth.allowed_domains`, default `["cavendish.ac.ug"]`).
- **Enforcement on the server:** managed Neon Auth has no sign-up hooks, so the app enforces the domain rule itself. On every request, `requireUser()` loads the session, and if the email domain is not allowed or there is no `users` row with an active role, it signs the user out and shows "Use your Cavendish university email".
- **Staff:** created by an admin with the Admin plugin, never by self sign-up. They sign in with an email code to their university mailbox, or with Google/Microsoft if the university uses them (Microsoft restricted with `--microsoft-tenant-id <university tenant>`). Sessions expire after 8 hours of inactivity.
- **2FA:** not available on managed Neon Auth today. Compensating controls: passwordless codes to a university mailbox, SSO where possible, rate limits on code requests (5 per hour per email, 20 per hour per IP), audit of every staff sign-in. Revisit when Neon ships MFA; if the office requires 2FA before that, move to self-managed Better Auth with the two-factor plugin (same database).
- **Roles** live in the app's `users.role` (`student`, `officer`, `admin`, `auditor`), checked in server code on every query.

## 5. Image Pipeline (compress first, images only)

**Client (before anything leaves the phone):**
1. `<input type="file" accept="image/jpeg,image/png,image/heic,image/heif,image/webp" capture="environment">` (camera) and a second input without `capture` (gallery). PDFs and other types are refused with the message in `brand-ui.md` section 11.
2. Decode. iOS Safari converts HEIC to JPEG when a file input accepts JPEG; on other browsers, if `createImageBitmap` fails on a HEIC file, lazy-load `heic2any` to convert it. If conversion still fails, ask the student to change the camera format or take a screenshot.
3. Reject if the long edge is under **800 px**. Downscale so the long edge is at most **1600 px**.
4. Quality checks on a 400 px grayscale copy:
   - **Darkness:** mean luminance under 60 (of 255) means "too dark".
   - **Blur:** variance of the Laplacian under a threshold (start at 60, tune with pilot photos) means "looks blurry".
   - Both are warnings with "Retake" or "Use anyway"; staff make the final decision.
5. Compress with `browser-image-compression`: `maxSizeMB: 0.4`, `maxWidthOrHeight: 1600`, `initialQuality: 0.8`, `fileType: "image/jpeg"`, auto-orient by EXIF. Re-drawing on a canvas removes EXIF and GPS data.
6. Show the preview with the original and final sizes ("4.2 MB → 312 KB").

**Upload:**
1. `POST /api/uploads/sign` with `{ docType, page, sizeBytes, sha256 }`.
2. The server checks the session, that the document type applies to this student, and `sizeBytes <= 1 MB`, then returns a presigned **PUT** link valid for 60 seconds for the key `students/{studentId}/{docType}/{uuid}.jpg`, signed with `ContentType: image/jpeg` and the exact `ContentLength`, so a different file size is refused by the storage service.
3. The browser uploads directly to the bucket.
4. `POST /api/documents/confirm` with the key. The server downloads the object (1 MB or less), checks that `sharp(buffer).metadata()` reports `format: "jpeg"`, the dimensions are between 800 and 1600 px on the long edge, and the SHA-256 matches. It then creates the `documents` row, marks the previous version `superseded`, and writes the audit entry. Anything invalid is deleted from the bucket and the student sees why.

**Viewing:** the owner and staff get a signed GET link valid for 5 minutes from `GET /api/documents/:id/url`, which also writes a `document.view` audit entry for staff. The bucket is never public and is never listed to clients.

**Offline (Phase 2):** if the upload fails because the phone is offline, the compressed JPEG is kept in IndexedDB and retried on the `online` event (and through Background Sync on Chromium). It is deleted from the phone after confirmation.

## 6. Data Model (Postgres on Neon)

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- Reference: ALL countries (ISO 3166-1), seeded once
CREATE TABLE countries (
  code         char(2) PRIMARY KEY,            -- ISO alpha-2, e.g. 'KE'
  name         text NOT NULL,                  -- 'Kenya'
  demonym      text,                           -- 'Kenyan'
  region       text,                           -- 'Africa', 'Asia', ...
  fee_exempt   boolean NOT NULL DEFAULT false, -- KE, TZ, RW, BI, SS = true (editable in Settings)
  selectable   boolean NOT NULL DEFAULT true   -- UG = false (citizens are not tracked)
);
CREATE INDEX countries_name_trgm ON countries USING gin (name gin_trgm_ops);

-- Login accounts live in Neon Auth (neon_auth schema); this is the app profile and role.
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id  text UNIQUE NOT NULL,
  email         citext UNIQUE NOT NULL,
  role          text NOT NULL CHECK (role IN ('student','officer','admin','auditor')),
  name          text NOT NULL,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE students (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid UNIQUE REFERENCES users(id),
  student_number     text UNIQUE NOT NULL,
  full_name          text NOT NULL,              -- as in passport
  email              citext UNIQUE NOT NULL,
  phone              text,                       -- E.164, e.g. +2547...
  faculty            text,
  programme          text,
  year_of_study      int CHECK (year_of_study BETWEEN 1 AND 7),
  intake             text,                       -- e.g. 'Aug 2025'
  is_continuing      boolean NOT NULL DEFAULT false,
  nationality_code   char(2) NOT NULL REFERENCES countries(code),
  passport_number    text,                       -- shown masked except to admins
  passport_expiry    date,
  verification       text NOT NULL DEFAULT 'pending' CHECK (verification IN ('pending','verified')),
  is_active          boolean NOT NULL DEFAULT true,
  left_on            date,                       -- graduation / withdrawal
  purge_after        date,                       -- left_on + 12 months
  consent_at         timestamptz,                -- privacy notice accepted
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX students_search ON students USING gin
  ((full_name || ' ' || student_number || ' ' || email::text) gin_trgm_ops);
CREATE INDEX students_nationality ON students(nationality_code);

-- One row per pass period (a renewal adds a new row)
CREATE TABLE pass_records (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pass_type        text NOT NULL DEFAULT 'student_pass',
  issue_date       date,
  expiry_date      date NOT NULL,
  duration_months  int CHECK (duration_months IN (3,6,12)),
  fee_status       text NOT NULL DEFAULT 'unpaid' CHECK (fee_status IN ('unpaid','paid','exempt')),
  fee_paid_on      date,
  expiry_verified  boolean NOT NULL DEFAULT false,
  verified_by      uuid REFERENCES users(id),
  verified_at      timestamptz,
  is_current       boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_current_pass ON pass_records(student_id) WHERE is_current;
CREATE INDEX pass_expiry ON pass_records(expiry_date) WHERE is_current;

-- One row per renewal attempt (the workflow)
CREATE TABLE renewal_cases (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  from_pass_id     uuid REFERENCES pass_records(id),     -- pass being renewed (null for a first pass)
  status           text NOT NULL DEFAULT 'documents_pending' CHECK (status IN
                   ('documents_pending','under_review','ready','submitted','renewed','closed')),
  submitted_on     date,                                  -- handed to immigration
  new_pass_id      uuid REFERENCES pass_records(id),      -- set when renewed
  opened_at        timestamptz NOT NULL DEFAULT now(),
  closed_at        timestamptz
);
CREATE UNIQUE INDEX one_open_case ON renewal_cases(student_id) WHERE status NOT IN ('renewed','closed');

-- Configurable document list
CREATE TABLE document_types (
  code         text PRIMARY KEY,   -- visa_page, passport_data, student_id, proof_of_registration,
                                   -- admission_letter, fees_statement, exam_results
  label        text NOT NULL,      -- 'Proof of Registration'
  hint         text,               -- 'Current semester, stamped'
  pages        int  NOT NULL DEFAULT 1,           -- admission_letter = 2
  applies_to   text NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all','continuing','new')),
  sort_order   int  NOT NULL,
  is_active    boolean NOT NULL DEFAULT true
);

CREATE TABLE documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  case_id       uuid REFERENCES renewal_cases(id),
  doc_type      text NOT NULL REFERENCES document_types(code),
  page          int  NOT NULL DEFAULT 1,
  version       int  NOT NULL DEFAULT 1,
  storage_key   text NOT NULL UNIQUE,
  size_bytes    int  NOT NULL CHECK (size_bytes <= 1048576),
  width         int, height int,
  sha256        char(64) NOT NULL,
  status        text NOT NULL DEFAULT 'uploaded'
                CHECK (status IN ('uploaded','approved','rejected','superseded')),
  reject_reasons text[],
  reject_note   text,
  reviewed_by   uuid REFERENCES users(id),
  reviewed_at   timestamptz,
  uploaded_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_live_doc ON documents(student_id, case_id, doc_type, page) NULLS NOT DISTINCT
  WHERE status <> 'superseded';
CREATE INDEX review_queue ON documents(uploaded_at) WHERE status = 'uploaded';

-- Reminder de-duplication: one row per (pass, kind, period)
CREATE TABLE reminders_log (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pass_id     uuid NOT NULL REFERENCES pass_records(id) ON DELETE CASCADE,
  kind        text NOT NULL,        -- d90 | d60 | d30 | d14 | d7 | d0 | overdue
  period      int  NOT NULL DEFAULT 0,  -- overdue: week number after expiry (1, 2, 3, ...)
  channel     text NOT NULL DEFAULT 'email',
  outbox_id   uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pass_id, kind, period)
);

-- Every outgoing email goes through the outbox (priority + daily cap)
CREATE TABLE email_outbox (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_email      citext NOT NULL,
  template      text NOT NULL,      -- reminder_d30, doc_rejected, staff_digest, ...
  data          jsonb NOT NULL,
  priority      int  NOT NULL,      -- 1 events, 2 reminders, 3 digests (sign-in codes go via Neon Auth)
  status        text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed')),
  attempts      int  NOT NULL DEFAULT 0,
  not_before    timestamptz NOT NULL DEFAULT now(),
  sent_at       timestamptz,
  provider_id   text,
  last_error    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outbox_ready ON email_outbox(priority, not_before) WHERE status = 'queued';

CREATE TABLE notes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  author_id   uuid NOT NULL REFERENCES users(id),
  body        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id         bigserial PRIMARY KEY,
  actor_id   uuid REFERENCES users(id),
  action     text NOT NULL,        -- document.view, document.approve, pass.edit, export.students, auth.signin ...
  entity     text, entity_id uuid,
  meta       jsonb,                -- never store image bytes or full passport numbers
  ip         inet,
  at         timestamptz NOT NULL DEFAULT now()
);
-- Append-only: the app role may INSERT and SELECT but not UPDATE or DELETE
REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM app_user;  -- app_user = the role in DATABASE_URL

CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_by uuid, updated_at timestamptz DEFAULT now());
-- keys: reminder_days [90,60,30,14,7,0], overdue_every_days 7, fee_usd 100, penalty_usd_per_day 20,
--       allowed_domains, email_daily_cap 100, reply_to, retention_months 12
```

### 6.1 Live status view

Validity is computed when it is read, from the date in Kampala, so it is correct even if the daily job did not run:

```sql
CREATE VIEW student_status AS
WITH today AS (SELECT (now() AT TIME ZONE 'Africa/Kampala')::date AS d)
SELECT s.id AS student_id,
       p.id AS pass_id,
       p.expiry_date,
       p.expiry_date - t.d                         AS days_left,
       CASE
         WHEN p.id IS NULL                 THEN 'no_record'
         WHEN p.expiry_date <  t.d         THEN 'expired'
         WHEN p.expiry_date - t.d <= 30    THEN 'urgent'
         WHEN p.expiry_date - t.d <= 90    THEN 'watch'
         ELSE 'valid'
       END                                         AS validity,
       GREATEST(t.d - p.expiry_date, 0)            AS overstay_days,
       COALESCE(c.status, 'not_started')           AS case_status,
       (s.passport_expiry IS NOT NULL
        AND p.expiry_date IS NOT NULL
        AND s.passport_expiry < p.expiry_date + INTERVAL '6 months') AS passport_warning
FROM students s
CROSS JOIN today t
LEFT JOIN pass_records p  ON p.student_id = s.id AND p.is_current
LEFT JOIN renewal_cases c ON c.student_id = s.id AND c.status NOT IN ('renewed','closed')
WHERE s.is_active;
```

At 5,000 students this view is fast enough to filter and sort directly; if it ever is not, materialise it and refresh it in the daily job.

### 6.2 Nationality handling
- The `countries` table is seeded with the **full ISO 3166-1 list** (249 entries) from a maintained package (for example `i18n-iso-countries`), with demonyms added. Nothing is hard-coded or limited.
- The combobox searches name, demonym and code; the dashboard filter lists every country, grouped by region, with the countries actually present shown first.
- Fee exemption is a flag on the country row, edited in Settings, never a code branch.

## 7. Status Engine

Two independent values, shown side by side in the UI:

| Pass validity (from dates, live) | Rule (`d` = days left, Kampala date) | Badge |
|---|---|---|
| No record | no current pass | grey "Not started" |
| Valid | d > 90 | green "Valid" |
| Watch | 31 ≤ d ≤ 90 | amber "Expires in d days" |
| Urgent | 0 ≤ d ≤ 30 | orange "d days left" / "Expires today" |
| Expired | d < 0 | red "Expired n days ago" + overstay (n × USD 20) |

| Renewal case (workflow) | Set when |
|---|---|
| Not started | no open case |
| Documents pending | case opened (by the student's first upload, or by staff); any required photo missing or rejected |
| Under review | all required photos uploaded, at least one not yet reviewed |
| Ready | all required photos approved (automatic) |
| Submitted | officer records the date handed to immigration |
| Renewed | officer enters the new expiry date: creates the new current pass, archives the old one, closes the case |
| Closed | withdrawn, graduated or cancelled |

The single badge used in tables is the **validity** badge; the case status appears next to it when a case is open. A pass is valid through the end of its expiry day; overstay day 1 is the next day. Leap years and month ends need no special code because Postgres `date` subtraction is exact.

## 8. Daily Job (`/api/cron/daily`)

`vercel.json`:

```json
{ "crons": [{ "path": "/api/cron/daily", "schedule": "0 3 * * *" }] }
```

Vercel cron schedules are in UTC, so `0 3 * * *` is 06:00 in Kampala. On the Hobby plan a daily cron can fire at any point within that hour, which is fine for this job. Set `export const maxDuration = 300` on the route.

1. Check `Authorization: Bearer ${CRON_SECRET}`.
2. **Queue reminders.** For each current pass of an active student, without a case in `submitted` or `renewed`: find the **most recent** threshold already reached (90, 60, 30, 14, 7, 0, or overdue week n). If that `(pass_id, kind, period)` is not in `reminders_log`, insert the log row and an outbox row in the same transaction. Only the latest threshold is used, so a missed day never sends a burst of old reminders, and the unique key makes reruns harmless.
3. **Drain the outbox** in priority order until the daily cap (setting `email_daily_cap`, minus emails already sent today) is reached, about 2 per second to stay inside Resend's rate limit. Failed sends are retried up to 3 times with backoff; what is left waits for the next run.
4. **Staff digest** (one email per officer): expiring within 30 days with no case, expired students, photos waiting more than 48 hours.
5. **Retention:** delete images and anonymise rows for students whose `purge_after` has passed (admin-approved list).
6. Write a `job.daily` audit entry with counts.

Event emails (rejection, approval) are queued with priority 1 and sent immediately by the request that created them; the outbox only holds them if sending fails.

## 9. Email (Resend over SMTP, sender "Visa Updates")

**Sender identity:**

- **From:** `Visa Updates <visaupdates@ashelycole.dev>` (pilot)
- **Reply-To:** `dos@cavendish.ac.ug`, so replies reach a person

**Environment variables:**

```
SMTP_HOST=smtp.resend.com
SMTP_PORT=587            # STARTTLS, or 465 for SSL
SMTP_USER=resend         # literally the word "resend"
SMTP_PASS=<Resend API key>
MAIL_FROM_NAME=Visa Updates
MAIL_FROM_ADDRESS=visaupdates@ashelycole.dev
MAIL_REPLY_TO=dos@cavendish.ac.ug
EMAIL_DAILY_CAP=100
```

**Setup:**
1. Add `ashelycole.dev` in Resend; publish the SPF, DKIM and DMARC records; wait for "Verified". Use a DMARC policy of at least `p=quarantine` once delivery is confirmed.
2. Create an API key with sending access only and put it in `SMTP_PASS`.
3. In Neon Auth, set custom SMTP to the same credentials, so sign-in codes also come from "Visa Updates".
4. Send tests to Gmail, Outlook and the university's own mail system and check none land in spam.

**Capacity (important):** the Resend free plan allows about 100 emails a day and 3,000 a month, and **sign-in codes count against it** once Neon Auth uses Resend. At the start of a semester several hundred students may sign in on the same day. The pilot (about 20 students) fits; **the full rollout needs a paid Resend plan**. Check the current Resend pricing before rollout.

**Code:** one Nodemailer transport built from the variables above. Nothing is tied to Resend, so moving to the university's mail system later (for example `visaupdates@cavendish.ac.ug` through Google Workspace or Microsoft 365) only changes the variables.

**Templates** (React Email, editable subject and body text in Settings): `reminder_d90`, `reminder_d60`, `reminder_d30`, `reminder_d14`, `reminder_d7`, `expiry_day`, `overdue_weekly`, `doc_rejected`, `doc_approved`, `all_approved`, `case_submitted`, `renewed`, `staff_digest`. Subjects start with "[Visa Updates]". Every template has the navy header with the crest, a plain-text part, and never contains a passport number or a document image.

## 10. Staff Dashboard and Student Portal

The visual system is `DESIGN.md` (tokens, components, do's and don'ts), and `prototype/index.html` shows it working. It replaces the pass card and expiry runway described in earlier versions.

- **Staff:** a collapsible navy sidebar (Overview, Triage queue, Review photos, Expiry calendar, Reports, Settings, Audit log), a top bar with Ctrl+K search. The overview opens with the greeting and its main action, then "Urgent right now" (overstaying, ending in 30 days, photos waiting, ready for immigration), then "Needs you today", the renewal pipeline and the trend charts. Lists are filtered by URL query parameters, so every count is a plain link.
- **Triage queue:** a table with tabs and filters; selecting a row opens a side panel to act without leaving the list.
- **Review queue:** large image viewer, decision panel, keyboard shortcuts (`A` approve, `X` reject, `J`/`K` next/previous, `R` rotate), undo for 8 seconds.
- **Student portal:** a status card ("Ends in 23 days") with one full-width next action, quick actions, the renewal steps, the document checklist with the camera sheet, pass details, messages, and profile and settings behind the avatar.

## 11. API Surface (route handlers / server actions)

| Method | Route | Who | Purpose |
|---|---|---|---|
| POST | `/api/uploads/sign` | student (own), staff | Presigned PUT link (60 s, exact length) |
| POST | `/api/documents/confirm` | student (own), staff | Verify the object, create the document row, supersede the old version |
| GET | `/api/documents/:id/url` | owner, staff | Signed view link (5 min); audited for staff |
| PATCH | `/api/documents/:id/review` | officer, admin | Approve or reject (reasons required) |
| GET/POST/PATCH | `/api/students` | staff | List with search and filters, create, update |
| GET | `/api/countries?q=` | all signed-in | Search all countries |
| POST/PATCH | `/api/passes`, `/api/passes/:id` | officer, admin | Create or edit a pass, verify expiry, record fee |
| POST/PATCH | `/api/cases`, `/api/cases/:id` | officer, admin | Open a case, mark submitted, mark renewed |
| POST | `/api/reminders/send` | officer, admin | Manual reminder (queued, priority 2) |
| GET | `/api/export/students?…` | officer, admin | CSV/XLSX export of the current filter (audited) |
| GET | `/api/cron/daily` | cron secret | Daily job |

Server actions are used for form posts inside the app; route handlers for anything called by the browser directly (uploads) or by cron.

## 12. Security and Privacy

- HTTPS only with HSTS; secure, httpOnly, SameSite=Lax session cookies (managed by Neon Auth); CSRF protection on mutations; a strict Content-Security-Policy (only the app origin, the storage endpoint for images, and Sentry).
- Role checks in server code on every query; students only ever query rows where `students.user_id = session user`. Document IDs are UUIDs, but access never relies on them being hard to guess.
- Private bucket; signed links of 5 minutes or less; no listing; keys never shown to students.
- EXIF and GPS removed on the phone; the server re-checks by decoding the image.
- Rate limits: sign-in code requests, upload signing (30 per hour per student), exports.
- Passport numbers shown masked (`•••••1234`) except to admins; never in emails, logs or Sentry.
- Every document view, approval, edit, export, deletion and staff sign-in goes to the append-only `audit_log`.
- **Data Protection and Privacy Act, 2019:** privacy notice and consent at first sign-in (what is collected, why, who sees it, that it is stored in the EU, how long it is kept, how to ask for a copy or a correction); the university registers with the PDPO as data controller; a named data protection contact in the Dean's office; retention of 12 months after leaving, then deletion of images and anonymisation of the record.
- Secrets only in environment variables; a separate Neon branch for staging and previews; daily backups with point-in-time restore (check the restore window of the Neon plan in use).

## 13. Brand Implementation

- **Tokens:** CSS variables from `brand-ui.md` section 13 in `app/globals.css`; shadcn/ui reads them, so every component is in Cavendish navy without per-component styling.
- **Fonts:** `next/font/google` with `Montserrat({ weight: "700" })`, `Roboto({ weight: ["400","500","700"] })`, `Roboto_Mono({ weight: "500" })`, all `display: "swap"`; fonts are downloaded at build time and served from the app.
- **Logo:** `public/brand/cuu-logo.svg` (horizontal lockup) and `cuu-crest.svg` (crest crop), used on navy surfaces only. Replace them with the official master files from Marketing and Communications when available.
- **PWA manifest:** `name: "Cavendish Visa Desk"`, `short_name: "Visa Desk"`, `theme_color: "#213769"`, `background_color: "#213769"`, icons 192/512 plus a maskable 512 (crest on navy).
- **Email and PDF:** shared navy header component with the lockup (PNG at 2×, because many email apps do not show SVG).

## 14. Project Structure

```
visa-desk/
  neon.ts                    auth + buckets
  vercel.json                cron
  app/
    (auth)/sign-in/          email code, SSO
    student/                 home (status card), documents, capture, pass, messages, profile
    staff/                   overview, students, students/[id], review, passes, reminders,
                             reports, settings, audit
    api/                     uploads, documents, students, passes, cases, countries,
                             reminders, export, cron
    manifest.ts  sw.ts       PWA
  components/
    brand/                   Logo, Crest
    shell/                   Sidebar (collapsible), TopBar, StudentHeader, TabBar
    status/                  StatusTag, UrgentBox, Pipeline
    documents/               ChecklistItem, ImageCapture, ReviewViewer
    data/                    DataTable, CountryCombobox, Filters
  emails/                    React Email templates + shared BrandHeader
  lib/
    db/                      drizzle schema, migrations, seed (countries, document_types, settings)
    auth/                    @neon/auth client, requireUser(), role guards, domain allow-list
    storage/                 Files SDK / S3 client (forcePathStyle), signed links
    images/                  compress.ts, quality.ts (blur/dark), heic.ts (client); verify.ts (server)
    mail/                    transport, outbox, renderer
    status/                  thresholds.ts, reminders.ts (latest-threshold logic)
    audit/                   audit()
  public/brand/              cuu-logo.svg, cuu-crest.svg, icons
  scripts/                   seed-countries.ts, import-students.ts
```

## 15. Testing and Rollout

- **Unit:** threshold selection (each boundary day, the day of expiry, the day after, a skipped day, leap years, end of month), Kampala date around midnight UTC, overstay amount, reminder de-duplication, document requirements for new vs. continuing students.
- **Integration:** upload flow with real JPEG, PNG, HEIC (iPhone), WebP and PDF inputs; oversize and undersize images; a forged `.jpg` that is really a PDF; role checks (a student requesting another student's document link gets 404); the outbox respecting the daily cap.
- **End-to-end (Playwright):** the five acceptance flows in PRD section 10, on a mobile viewport and with throttled 3G.
- **Accessibility:** axe checks in CI; manual TalkBack pass on an Android Go phone; keyboard-only run through the review queue.
- **UAT:** pilot with Dean's office staff and about 20 students, using real photos from low-end Android phones; tune the blur threshold from these photos.
- **Rollout:** import current students by CSV; announce by email, notice board and orientation; run the old and new processes side by side for two to four weeks; switch Resend to a paid plan before the full intake.

## 16. Future Enhancements

- OCR of the visa page to pre-fill the expiry date (staff still confirm).
- SMS/WhatsApp reminders via Africa's Talking.
- TOTP 2FA for staff once managed Neon Auth supports it.
- Immigration appointment tracking and new-arrival registration reminders.
- Payment reference capture for pass fees.
