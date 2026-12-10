<div align="center">

<img src="public/brand/cuu-logo.svg" alt="Cavendish University Uganda" width="260">

# Visa Desk

**Student-pass tracking for international students at Cavendish University Uganda**

The Dean of Students office sees who needs a renewal, who is overstaying and what to do next.<br>
Students upload their documents from their phone and always know their next step.

[![Status](https://img.shields.io/badge/status-in%20development-DC6803?style=flat-square)](#roadmap)
[![Phase](https://img.shields.io/badge/phase-MVP%20%C2%B7%20Plan%201%20of%206-213769?style=flat-square)](docs/superpowers/plans/2026-12-10-visadesk-roadmap.md)
[![Accessibility](https://img.shields.io/badge/WCAG-2.2%20AA-067647?style=flat-square)](#accessibility-and-privacy)
[![Data protection](https://img.shields.io/badge/Uganda%20DPPA-2019-067647?style=flat-square)](#accessibility-and-privacy)
[![Licence](https://img.shields.io/badge/licence-internal%20use-475467?style=flat-square)](#licence)

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Neon](https://img.shields.io/badge/Neon-Postgres%20%C2%B7%20Auth%20%C2%B7%20Storage-00E599?style=flat-square&logo=postgresql&logoColor=white)](https://neon.com)
[![Vitest](https://img.shields.io/badge/tested%20with-Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev)
[![Playwright](https://img.shields.io/badge/e2e-Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev)
[![Vercel](https://img.shields.io/badge/hosted%20on-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com)

[Overview](#overview) · [Features](#features) · [Use cases](#use-cases) · [Data flow](#data-flow-diagrams) · [Architecture](#architecture) · [SDLC](#software-development-life-cycle) · [Getting started](#getting-started) · [Deployment](#deployment) · [Structure](#project-structure) · [Roadmap](#roadmap)

</div>

---

## Overview

International students in Uganda need a valid **student pass**. When a pass runs out, the student owes **USD 20 for every day** they stay. Today the Dean of Students office tracks expiry dates by hand, and students learn too late that they needed to renew.

Visa Desk replaces that with one system:

| For | What they get |
|---|---|
| 🎓 **Students** | One sentence ("Your pass ends in 23 days") and one button ("Upload 3 documents"). Phone-first; photos are compressed on the phone before upload. |
| 🧑‍💼 **Officers** | A triage queue sorted by urgency, a side panel to act without leaving the list, and fast photo review with keyboard shortcuts. |
| 🏛️ **The Dean** | "Urgent right now" at a glance, a short "Needs you today" list, trends, and a printable compliance report on the university letterhead. |
| 🛠️ **System admin** | Adds staff and sets their roles, and helps students whose sign-in or registration failed. |
| 🔍 **Auditor** | Read-only reports and the audit log, which cannot be edited. |

> [!TIP]
> **See it before it is built.** Open [`docs/prototype/index.html`](docs/prototype/index.html) in a browser (double-click it). Use the switch in the bottom-right corner to move between the staff and student views. All data in the prototype is sample data.

---

## Features

<details open>
<summary><b>Students (phone)</b></summary>

- Sign in with **Google** (the university's Google Workspace) or a one-time code by email. No passwords.
- A status card with the days left, the end date and a progress bar, plus one full-width next action.
- **Document checklist** (7 documents, 7–8 photos): camera or gallery, compressed on the phone to ≤ 1600 px and ≤ 400 KB, with blur and darkness checks before sending.
- "How your renewal works" in four plain steps, messages from the office, and pass details.
- **Profile and settings** behind the initials avatar: contact details, passport, reminder preferences (email, SMS), language, download my data, sign out.

</details>

<details>
<summary><b>Staff (desktop)</b></summary>

- **Overview:** greeting with the main action, then an **Urgent right now** box (overstaying, ending in 30 days, photos waiting, ready for immigration). Every number opens the list behind it.
- **Needs you today:** each task is one plain sentence and one large button.
- **Triage queue:** tabs, search and filters, bulk reminders; selecting a row opens a side panel with the status, documents, pass history and notes.
- **Review photos:** zoom and rotate, reject reasons as chips, approve or reject with `A` / `X`, and undo within 8 seconds.
- **Expiry calendar:** passes ending each day; remind everyone due that day in one step.
- **Reports:** compliance summary with a trend chart, overstay exposure in USD, and students by nationality. Prints on the letterhead.
- **Ctrl + K** search for any student or action, and a **collapsible sidebar** (`[` key).

</details>

<details>
<summary><b>System admin</b></summary>

- **People and roles:** add a person, choose a role in plain words (Officer, Admin, Auditor), switch accounts off and on. An admin cannot remove their own access.
- **Sign-in problems:** who failed to sign in and why ("Used a personal email", "Account is switched off", "Waiting for the office to confirm their student number"), with a one-click fix where one exists.

</details>

<details>
<summary><b>Rules the system enforces</b></summary>

| Rule | Value |
|---|---|
| Time zone for every date | Africa/Kampala (EAT, UTC+3) |
| A pass is valid through | the end of its expiry day; overstay day 1 is the next day |
| Validity bands | Expired (< 0 days) · Urgent (0–30) · Watch (31–90) · Valid (> 90) · No record |
| Overstay penalty | USD 20 per day (configurable) |
| Pass fee | USD 100 for 3, 6 or 12 months (configurable) |
| Fee-exempt nationalities | Kenya, Tanzania, Rwanda, Burundi, South Sudan (configurable) |
| Not tracked | Ugandan citizens |
| Reminders | 90, 60, 30, 14, 7 days before, on the day, then weekly; never a burst of missed ones |
| Sign-in domains | `cavendish.ac.ug` and its subdomains |

</details>

---

## Use cases

```mermaid
flowchart LR
    student(("🎓 Student"))
    officer(("🧑‍💼 Officer"))
    dean(("🏛️ Dean / Admin"))
    auditor(("🔍 Auditor"))
    google(["Google Workspace"])
    mail(["Resend email"])

    subgraph VD["Visa Desk"]
        UC1([Sign in])
        UC2([Complete profile])
        UC3([Upload document photos])
        UC4([See pass status and next step])
        UC5([Manage profile and reminders])
        UC6([Review and approve photos])
        UC7([Triage students and send reminders])
        UC8([Record pass, submission and renewal])
        UC9([View overview and reports])
        UC10([Manage people and roles])
        UC11([Fix sign-in problems])
        UC12([Read audit log])
        UC13([Send reminders and event emails])
    end

    student --- UC1 & UC2 & UC3 & UC4 & UC5
    officer --- UC1 & UC6 & UC7 & UC8 & UC9
    dean --- UC9 & UC10 & UC11 & UC12
    auditor --- UC9 & UC12
    UC1 -.uses.- google
    UC13 -.uses.- mail
    UC6 -.triggers.- UC13
```

<details>
<summary><b>Main scenarios, step by step</b></summary>

| # | Scenario | Actor | Happy path | Acceptance check |
|---|---|---|---|---|
| 1 | Upload a document | Student | Opens Documents → Add → takes a photo → sees "4.2 MB → 312 KB" → Use this photo → "Under review" | ≤ 400 KB, ≤ 1600 px, under 5 s on 4G; a PDF is refused with a message |
| 2 | Review a photo | Officer | Opens the oldest photo → chooses "Blurry" → Reject → the student is emailed | Email within 2 minutes; the checklist shows the reason and "Retake photo" |
| 3 | Check a pass | Anyone | Pass ending 31/12/2026 | "21 days left" on 10/12, "Expires today" on 31/12, "Expired 1 day ago · USD 20" on 01/01/2027 |
| 4 | Daily reminders | System | Job runs at 06:00 Kampala | A rerun sends nothing twice; a missed day sends only the latest reminder |
| 5 | Privacy | Student | Tries another student's document link | Refused; every staff view of a document is in the audit log |
| 6 | Add a staff member | Admin | People and roles → Add a person → Officer | The person signs in with Google and lands in the staff app |
| 7 | Help a stuck student | Admin | Sign-in problems → "Waiting for the office to confirm" → Confirm student | The student's next sign-in reaches their home screen |

</details>

---

## Data flow diagrams

<details open>
<summary><b>Level 0: context</b></summary>

```mermaid
flowchart LR
    S["🎓 Student"] -- "profile, document photos" --> VD(("0<br>Visa Desk"))
    VD -- "status, next step, decisions" --> S
    O["🧑‍💼 Officer"] -- "reviews, pass records, case updates" --> VD
    VD -- "queues, student files" --> O
    D["🏛️ Dean / Admin"] -- "people, roles, settings" --> VD
    VD -- "overview, reports" --> D
    A["🔍 Auditor"] -. "read-only" .-> VD
    G["Google Workspace"] -- "verified identity" --> VD
    VD -- "emails" --> R["Resend (SMTP)"]
    R -- "codes, reminders, decisions" --> S
    O -. "files handed over in person" .-> I["Immigration (DCIC)"]
```

</details>

<details>
<summary><b>Level 1: processes and data stores</b></summary>

```mermaid
flowchart TB
    S["🎓 Student"]
    O["🧑‍💼 Officer"]
    D["🏛️ Dean / Admin"]
    G["Google / email code"]
    R["Resend"]

    P1(("1.0<br>Sign in and<br>check role"))
    P2(("2.0<br>Manage<br>profile"))
    P3(("3.0<br>Upload and verify<br>photos"))
    P4(("4.0<br>Review<br>documents"))
    P5(("5.0<br>Track passes<br>and cases"))
    P6(("6.0<br>Notify"))
    P7(("7.0<br>Report"))
    P8(("8.0<br>Administer"))

    D1[("D1 users")]
    D2[("D2 students")]
    D3[("D3 pass records<br>and cases")]
    D4[("D4 documents")]
    D4b[("D4b private bucket<br>(JPEG only)")]
    D5[("D5 outbox and<br>reminders log")]
    D6[("D6 audit log<br>(append-only)")]
    D7[("D7 settings and<br>countries")]

    S --> P1
    G --> P1
    P1 <--> D1
    P1 --> D6
    S -- "details" --> P2 <--> D2
    P2 --> D7
    S -- "compressed JPEG" --> P3
    P3 -- "signed PUT, 60 s" --> D4b
    P3 --> D4
    O -- "approve / reject" --> P4
    P4 <--> D4
    P4 -- "signed GET, 5 min" --> D4b
    P4 --> D6
    P4 --> P6
    O -- "expiry, submitted, renewed" --> P5 <--> D3
    P5 --> D6
    P5 -- "thresholds reached" --> P6
    P6 <--> D5
    P6 --> R
    D3 --> P7
    D2 --> P7
    P7 -- "overview, reports" --> D
    D -- "people, roles, settings" --> P8
    P8 --> D1 & D7
    P8 --> D6
```

</details>

<details>
<summary><b>Pass validity and the renewal case</b></summary>

Two separate values are shown side by side. **Validity** is computed from the dates every time it is read. The **case** is set by the workflow.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> not_started
    not_started --> documents_pending: first upload or staff opens a case
    documents_pending --> under_review: all required photos uploaded
    under_review --> documents_pending: a photo is rejected
    under_review --> ready: all photos approved
    ready --> submitted: officer records the hand-over date
    submitted --> renewed: officer enters the new expiry date
    renewed --> [*]
    documents_pending --> closed: withdrawn or graduated
    closed --> [*]
```

</details>

<details>
<summary><b>Upload sequence</b></summary>

```mermaid
sequenceDiagram
    autonumber
    actor S as Student (phone)
    participant App as Visa Desk (Next.js)
    participant B as Private bucket
    participant DB as Postgres
    S->>S: Photo → resize ≤1600 px → JPEG ≤400 KB → strip location data
    S->>App: POST /api/uploads/sign {type, size, sha256}
    App->>App: Session, role, document applies to this student?
    App-->>S: Signed PUT link (60 s, exact size)
    S->>B: PUT image
    S->>App: POST /api/documents/confirm {key}
    App->>B: Read object
    App->>App: Decode: JPEG? 800–1600 px? hash matches?
    App->>DB: Insert document, supersede old version, audit
    App-->>S: "Under review"
```

</details>

---

## Architecture

```mermaid
flowchart LR
    subgraph Client
        P["Browser / installable app<br>compresses photos on the phone"]
    end
    subgraph Vercel["Vercel · fra1"]
        N["Next.js 16<br>pages, server actions, route handlers"]
        C["Daily cron 06:00 EAT"]
    end
    subgraph Neon["Neon · aws-eu-central-1 (Frankfurt)"]
        PG[("Postgres<br>app schema")]
        AU["Neon Auth<br>(managed Better Auth)"]
        OS[("Object Storage<br>private bucket")]
    end
    GW["Google Workspace"]
    RS["Resend SMTP<br>'Visa Updates'"]

    P <--> N
    P -- "signed upload" --> OS
    N <--> PG
    N <--> AU
    AU <--> GW
    N -- "signed links" --> OS
    N --> RS
    AU -- "sign-in codes" --> RS
    C --> N
```

<details>
<summary><b>Technology choices</b></summary>

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript strict |
| UI | Tailwind CSS 4 with the Cavendish tokens from [`docs/DESIGN.md`](docs/DESIGN.md), Lucide icons, Montserrat 700 and Roboto |
| Database | Neon Postgres; plain SQL migrations; Drizzle ORM for typed queries |
| Sign-in | Neon Auth: Google (university Workspace) and email one-time codes |
| Files | Neon Object Storage, private bucket, signed links only |
| Email | Resend over SMTP (Nodemailer), sender "Visa Updates", replies to `dos@cavendish.ac.ug` |
| Tests | Vitest, Testing Library, PGlite (in-memory Postgres), Playwright |
| Hosting | Vercel, Frankfurt region, next to the database |

Full detail: [`docs/TECHNICAL-DESIGN.md`](docs/TECHNICAL-DESIGN.md).

</details>

---

## Software development life cycle

```mermaid
flowchart LR
    R["1 · Requirements<br>PRD v1.1"] --> D["2 · Design<br>technical design,<br>DESIGN.md, prototype"]
    D --> PL["3 · Plan<br>6 MVP plans,<br>test-first tasks"]
    PL --> B["4 · Build<br>red → green →<br>commit per task"]
    B --> T["5 · Test<br>unit, database,<br>e2e, accessibility"]
    T --> RV["6 · Review<br>whole-branch review,<br>fixes with tests"]
    RV --> DP["7 · Deploy<br>Neon branch → Vercel<br>preview → production"]
    DP --> M["8 · Pilot and maintain<br>20 students, then<br>full intake"]
    M -. "feedback" .-> R
```

| Stage | Output | Where |
|---|---|---|
| 1. Requirements | Problem, users, 45 functional requirements, acceptance criteria | [`docs/PRD.md`](docs/PRD.md) |
| 2. Design | Data model, status engine, security; visual system; clickable prototype | [`docs/TECHNICAL-DESIGN.md`](docs/TECHNICAL-DESIGN.md), [`docs/DESIGN.md`](docs/DESIGN.md), [`docs/prototype/`](docs/prototype/index.html) |
| 3. Planning | Roadmap and step-by-step plans with exact tests | [`docs/superpowers/plans/`](docs/superpowers/plans/) |
| 4. Build | Each task: write the failing test, make it pass, commit | `src/` (app, components, server, domain, db) |
| 5. Testing | Unit and database tests on every change; end-to-end on mobile and desktop | `tests/` |
| 6. Review | Fresh review of each finished plan before it merges | pull requests |
| 7. Deployment | Every branch gets its own Neon database copy and Vercel preview | Neon, Vercel |
| 8. Maintenance | Pilot feedback, daily-job monitoring, error tracking | Sentry, Neon logs |

```mermaid
gantt
    title Release plan
    dateFormat YYYY-MM-DD
    axisFormat %d %b
    section MVP (5 weeks)
    Plan 1 Foundation              :active, p1, 2026-12-10, 5d
    Plan 2 Student onboarding      :p2, after p1, 4d
    Plan 3 Documents and upload    :p3, after p2, 6d
    Plan 4 Review and email        :p4, after p3, 5d
    Plan 5 Staff workspace         :p5, after p4, 8d
    Plan 6 Hardening and pilot     :p6, after p5, 5d
    section Phase 2 (3 weeks)
    Reminders, imports, reports, settings :ph2, after p6, 15d
```

---

## Getting started

> [!IMPORTANT]
> You need **Node.js 22 or later**, **npm 11**, and the **Neon CLI** (`npm i -g neonctl`). Secrets live only in `.env.local`, which git ignores.

<details open>
<summary><b>1. Install and run the tests</b></summary>

```bash
npm install
npx playwright install chromium
npm test            # unit and database tests (no internet needed)
```

</details>

<details>
<summary><b>2. Connect to Neon</b></summary>

```bash
neon link                  # choose the Visa Desk project (aws-eu-central-1)
neon checkout dev          # your own branch of the database, users and files
neon deploy                # provisions auth and the private "documents" bucket
neon env pull              # writes .env.local
npm run db:migrate         # as the owner (DATABASE_URL_OWNER)
npm run db:app-role        # creates the limited app_user role and saves DATABASE_URL
npm run db:seed            # 249 countries, 7 document types, settings
```

</details>

<details>
<summary><b>3. Create the first admin and start the app</b></summary>

```bash
npx tsx scripts/create-staff.ts --email dean@cavendish.ac.ug --name "Dean of Students" --role admin
npm run dev                # http://localhost:3000
```

After that, the admin adds everyone else from **Settings → People and roles**.

</details>

<details>
<summary><b>All scripts</b></summary>

| Command | What it does |
|---|---|
| `npm run dev` | Start the app locally |
| `npm run build` | Production build (includes type checks) |
| `npm test` | Vitest: unit, component and database tests |
| `npm run test:e2e` | Playwright on desktop and a Pixel 7 viewport |
| `npm run typecheck` | TypeScript, no output files |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Apply new SQL migrations |
| `npm run db:seed` | Seed countries, document types and settings (safe to rerun) |
| `npm run db:app-role` | Create the limited `app_user` database role (safe to rerun) |

</details>

<details>
<summary><b>Environment variables</b></summary>

See [`.env.example`](.env.example). The groups are:

- **Database:** `DATABASE_URL` (app role) and `DATABASE_URL_OWNER` (migrations).
- **Auth:** `NEON_AUTH_BASE_URL`.
- **Storage:** `AWS_*`, written by `neon env pull`.
- **Email:** `SMTP_*`, `MAIL_*`, `EMAIL_DAILY_CAP`.
- **Cron:** `CRON_SECRET`.

</details>

---

## Deployment

The app runs on **Vercel in Frankfurt (`fra1`)**, next to the Neon database in `aws-eu-central-1`. [`vercel.json`](vercel.json) pins the region, and [`.vercelignore`](.vercelignore) keeps docs and tests out of the upload.

```mermaid
flowchart LR
    B["Feature branch"] -- push --> PR["Pull request"]
    PR -- "Vercel preview<br>+ Neon branch" --> PV["Preview URL"]
    PR -- merge --> M["main"]
    M -- "Vercel production" --> P["visa desk (fra1)"]
```

<details>
<summary><b>First deployment, step by step</b></summary>

1. Import the GitHub repository in Vercel. The framework (Next.js) and the build command are read from `vercel.json`.
2. Under **Integrations**, add **Neon** and link the Visa Desk project. Vercel then gets `DATABASE_URL` (the owner role) for production.
3. Provision the production branch and its limited database role (run once, as the owner):

   ```bash
   neon config apply --branch main                       # auth + private bucket
   neon env pull --branch main --file .env.production.local
   # copy DATABASE_URL to DATABASE_URL_OWNER in that file, then:
   npx tsx --env-file=.env.production.local scripts/db.ts migrate
   npx tsx --env-file=.env.production.local scripts/db.ts seed
   npx tsx --env-file=.env.production.local scripts/create-app-role.ts --env-file=.env.production.local
   ```

4. Under **Settings → Environment Variables** (Production), add the rest from [`.env.example`](.env.example):

   | Variable | Where it comes from |
   |---|---|
   | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | the Neon integration (owner role, used only as a fallback) |
   | `APP_DATABASE_URL` | `.env.production.local` after step 3 (limited `app_user` role; mark it sensitive) |
   | `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` | `.env.production.local` |
   | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION` | `.env.production.local` (mark the keys sensitive) |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | `smtp.resend.com`, `587`, `resend`, your Resend API key |
   | `MAIL_FROM_NAME`, `MAIL_FROM_ADDRESS`, `MAIL_REPLY_TO`, `EMAIL_DAILY_CAP` | `Visa Updates`, `visaupdates@…`, `dos@cavendish.ac.ug`, `100` |
   | `CRON_SECRET` | a long random string |

5. Trust the production addresses in Neon sign-in: `neon neon-auth domain add https://<your-domain> --branch main`. For Google sign-in with your own OAuth app, set its redirect to `{NEON_AUTH_BASE_URL}/callback/google`.
6. Deploy. The daily reminder job (06:00 Kampala) is added to `vercel.json` in Phase 2.

> [!CAUTION]
> `vercel link` and `vercel env pull` overwrite `.env.local` with Vercel's settings, which point at production. Afterwards run `neon env pull --branch dev --file .env.local` to get your dev settings back.

</details>

> [!WARNING]
> Never paste secrets into `vercel.json` or commit `.env.local`. Every secret belongs in Vercel's environment settings.

---

## Project structure

The code is layered. Each layer may only use the layers below it, so business rules never depend on screens or the database driver.

```mermaid
flowchart TB
    A["<b>src/app</b><br>routes and pages"] --> C["<b>src/components</b><br>UI building blocks"]
    A --> SV["<b>src/server</b><br>use cases: sign-in, roles, admin, audit"]
    C --> DM["<b>src/domain</b><br>pure rules: dates, validity, penalties"]
    SV --> DM
    SV --> DB["<b>src/db</b><br>schema, migrations, queries"]
    DB --> PG[("Neon Postgres")]
```

```text
visa-desk/
├── src/
│   ├── app/                 PRESENTATION: Next.js routes
│   │   ├── sign-in/         Google and email-code sign-in
│   │   ├── student/         student portal (home, documents, pass, messages, profile)
│   │   ├── staff/           staff app (overview, queue, review, calendar, reports)
│   │   │   └── admin/       people and roles, sign-in problems
│   │   └── api/             auth, uploads, documents, cron
│   ├── components/          PRESENTATION: shell (sidebar, headers), status tags
│   ├── server/              APPLICATION: auth, admin, audit (side effects live here)
│   ├── domain/              DOMAIN: pure rules with no I/O (pass status, Kampala dates)
│   ├── db/                  DATA: SQL migrations, Drizzle schema, seeds, client
│   └── proxy.ts             sends signed-out visitors to /sign-in
├── tests/                   mirrors src/ (domain, db, server, components) + e2e/
├── scripts/                 database migrate/seed, create the first admin
├── public/brand/            Cavendish logo and crest
├── docs/
│   ├── PRD.md               requirements
│   ├── TECHNICAL-DESIGN.md  architecture, data model, security
│   ├── DESIGN.md            visual system: tokens, components, rules
│   ├── PRODUCT.md           product context for the design tools
│   ├── brand-ui.md          brand research
│   ├── prototype/           clickable HTML prototype (sample data)
│   └── superpowers/plans/   roadmap and step-by-step build plans
├── neon.ts                  Neon services (auth and private bucket)
├── .env.example             every setting the app reads (no secrets)
└── docker/                  (coming) Dockerfile and compose for local runs
```

> [!NOTE]
> **Docker is next.** A `Dockerfile` and `compose.yaml` will run the app with a local Postgres, so it works the same on any machine. Until then, use the steps in [Getting started](#getting-started).

---

## Roadmap

- [ ] **Plan 1: Foundation.** App, Cavendish shells, database and status view, seeds, Google and email-code sign-in, roles, audit log, system admin console. *In progress.*
- [ ] **Plan 2: Student onboarding.** Consent, profile, all-countries search, fee exemption, passport warning, profile and settings.
- [ ] **Plan 3: Documents.** Camera upload, on-phone compression and quality checks, signed upload, checklist.
- [ ] **Plan 4: Review and email.** Review queue, approve/reject with undo, branded emails through the outbox.
- [ ] **Plan 5: Staff workspace.** Passes and cases, overview, triage queue with side panel, Ctrl+K, calendar.
- [ ] **Plan 6: Hardening and pilot.** Security headers, rate limits, installable app, accessibility in CI, acceptance tests, go-live.
- [ ] **Phase 2:** daily reminders, staff digest, CSV import, exports and PDF reports, settings, editable templates, offline retry.
- [ ] **Phase 3:** SMS and WhatsApp, reading the expiry date from the photo, two-factor sign-in, immigration appointments.

Details: [`docs/superpowers/plans/2026-12-10-visadesk-roadmap.md`](docs/superpowers/plans/2026-12-10-visadesk-roadmap.md).

---

## Accessibility and privacy

- **WCAG 2.2 AA:** text contrast of at least 4.5:1, status always shown in words as well as colour, full keyboard use for staff, a visible focus ring, and 200% zoom without loss.
- **Uganda Data Protection and Privacy Act, 2019:** consent notice at first sign-in, data minimisation, and deletion of images 12 months after a student leaves. Data is stored in the EU (Frankfurt), which the university has accepted.
- **Security:**
  - private storage with signed links that expire within 5 minutes;
  - role checks on every query;
  - passport numbers masked except for admins;
  - an audit log that nobody can edit, including the app's own database account.

---

## Brand

Cavendish navy `#213769`, crest silver `#BCBEC0`, white surfaces, Montserrat 700 headings and Roboto text. The crest appears on navy only. The full rules are in [`docs/DESIGN.md`](docs/DESIGN.md).

> [!NOTE]
> The Cavendish University Uganda name, crest and logo belong to the university and are used with its approval. Replace the files in `public/brand/` with the master files from Marketing and Communications when they are available.

---

## Licence

Internal software for Cavendish University Uganda, Office of the Dean of Students. Not for redistribution.

<div align="center"><sub>Built for the Office of the Dean of Students · Cavendish University Uganda · <i>Educare Mundum</i></sub></div>
