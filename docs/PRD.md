# Product Requirements Document (PRD)

**Product:** Cavendish Visa Desk
**Client:** Dean of Students Office, Cavendish University Uganda
**Status:** Draft v1.1
**Date:** 10 December 2026
**Related:** `TECHNICAL-DESIGN.md` (technical design), `DESIGN.md` (visual design system), `brand-ui.md` (brand and UI specification), `prototype/index.html` (clickable UI prototype)

---

## What changed in v1.1

| Area | Change | Why |
|---|---|---|
| Staff sign-in | "Password + optional 2FA" replaced with admin-created accounts, passwordless email codes or university SSO, and compensating controls; TOTP 2FA moved to Phase 3 | Neon Auth (managed) does not offer MFA/2FA yet; it is on Neon's roadmap |
| Status model | One mixed status list split into two: **pass validity** (time-based) and **renewal case** (workflow) | A student can be "Expired" and "Under review" at the same time; one list forced a wrong choice |
| Fee exemption | Renamed from "visa exempt" to **fee exempt**; added an open question on DRC and Somalia | EAC students still need a pass and still pay the overstay penalty; only the fee is waived. The EAC now has 8 members, not 6 |
| New: passport validity | Track passport expiry and warn when it ends before or soon after the pass | An expiring passport blocks a pass renewal |
| New: re-uploads | Document versions kept; a re-upload supersedes the previous photo | The v1.0 model lost history on re-upload |
| New: onboarding | Account linking by student number, staff CSV import, Ugandan citizens excluded | v1.0 did not say how a student record is created or matched |
| Email capacity | Sign-in codes counted against the email quota; paid Resend plan required before full rollout | 100 emails a day cannot cover sign-ins at the start of term |
| Privacy | PDPO registration, cross-border storage (data hosted in the EU), named data protection contact | Required by the Data Protection and Privacy Act, 2019 |
| Branding | Requirements for the university identity, accessibility (WCAG 2.2 AA) and copy | Researched from cavendish.ac.ug; detailed in `brand-ui.md` |
| Consistency | SMS/WhatsApp is Phase 3 everywhere; dates and time zone rules made exact | v1.0 said Phase 2 in one place and Phase 3 in another |
| Acceptance criteria | Added for the five core flows | So the pilot can be signed off objectively |

---

## 1. Overview

Cavendish Visa Desk is a mobile-friendly web app (PWA) that replaces the manual, email-based student pass process at the Dean of Students office. International students photograph their documents, which are **compressed on the phone and stored as JPG images only**. Staff review them, track every student's pass status and expiry date from one dashboard, and the system reminds students and staff automatically before a pass expires.

The app carries the university's identity (Cavendish navy and silver, the crest, Montserrat and Roboto) so students recognise it as an official university service.

## 2. Problem Statement

Today, students email scanned documents to `dos@cavendish.ac.ug`. Everything is tracked by hand, which causes:

1. Passes expire without anyone noticing.
2. Staff cannot tell whose pass is about to expire.
3. Staff cannot tell who has already renewed.
4. Students are penalised for illegal stay (USD 20 per day under the immigration fees schedule) because they apply late.
5. Documents arrive in the wrong format (PDF instead of JPG), are unreadable, or are incomplete.
6. There is no single record or history per student.

## 3. Goals and Non-Goals

### Goals
- G1. Zero unnoticed pass expiries.
- G2. One searchable record per international student, covering every nationality.
- G3. Standardised, complete, compressed image submissions.
- G4. A staff dashboard that shows pass health at a glance.
- G5. Automated reminders to students and staff.

### Non-Goals (v1)
- Submitting applications to the Directorate of Citizenship and Immigration Control (DCIC) directly.
- Online fee payment (the fee is only recorded as paid, unpaid or exempt).
- Accepting PDFs or any non-image file type.
- Native mobile apps (a PWA is enough).
- Tracking Ugandan citizens (they do not need a student pass).

## 4. Users and Roles

| Role | Description | Key abilities |
|---|---|---|
| **Student** | International student holding or needing a student pass | Upload documents, see checklist and status, enter pass details, get reminders |
| **Visa Officer** | Dean of Students staff running the desk | Review documents, edit pass records, mark paid/submitted/renewed, send reminders, export |
| **Dean / Admin** | Head of the office | Everything above, plus staff accounts, settings, audit log, reports, data deletion |
| **Auditor (read-only)** | Optional, e.g. university internal audit or the data protection contact | View dashboards, reports and the audit log; no document images by default |

## 5. Mandatory Documents (from the office notice)

All documents must be **originals, photographed or scanned, and uploaded as images** (compressed to JPG automatically on the phone).

| # | Document | Images | Who |
|---|---|---|---|
| 1 | Current visa / student pass page | 1 | All |
| 2 | Passport data page | 1 | All |
| 3 | Student ID card (front) | 1 | All |
| 4 | Current Proof of Registration form | 1 | All |
| 5 | Acceptance / admission letter | 2 (page 1 and page 2) | All |
| 6 | Tuition / fees statement (from Accounts) | 1 | All |
| 7 | Stamped exam results | 1 | **Continuing students only** |

That is 7 documents and 7 or 8 images per student. The list is configurable by an admin (document types, image count per type, who it applies to).

## 5.1 Business Rules

From the office notice, checked against public sources (see section 13):

- The student pass fee is **USD 100**, paid in Uganda shillings at the time of application. *(Configurable.)*
- The fee is the same for 3, 6 or 12 months. The maximum student pass duration is 12 months.
- Students should apply **a month or more before expiry**.
- The overstay (illegal stay) penalty is **USD 20 per day**, for every nationality. *(Configurable, because the fee schedule can change.)*
- The fee is waived for students from **Kenya, Tanzania, Rwanda, Burundi and South Sudan**, but they still need a pass and the overstay penalty still applies. *(Configurable list; see open question 6 on DRC and Somalia.)*
- All inquiries and feedback go through the student's university email unless the student is personally invited to the office or to immigration.
- Ugandan citizens are not international students for this system and cannot create a profile.

## 6. Functional Requirements

Priority: **M** = MVP, **P2** = Phase 2, **P3** = Phase 3.

### 6.1 Authentication and Access
- FR-1 (M). Students sign in with their university email using a **one-time code** sent by email (magic link optional). No passwords. Only addresses on the allowed domains can register; the list is configurable and defaults to `cavendish.ac.ug` (to be confirmed with IT, open question 7).
- FR-2 (M). Staff accounts are created only by an admin (no self sign-up). Staff sign in with their university email and a **one-time code** sent to their university mailbox, so the mailbox's own protection (and 2FA, if IT has enabled it) guards the account. Staff sessions expire after 8 hours of inactivity. TOTP two-factor authentication is added when the auth provider supports it (P3).
- FR-2a (M). If the university uses Google Workspace or Microsoft 365, staff sign in with that account instead (single sign-on, restricted to the university's own tenant), which inherits the university's 2FA. This is the preferred option.
- FR-3 (M). Role-based access control: students see only their own data; officers and admins see all students; auditors see aggregates and the audit log.

### 6.2 Student Profile and Onboarding
- FR-4 (M). Profile fields: full name (as in passport), student number, programme, faculty, year of study, intake, student status (new or continuing), phone (with country code), university email, **nationality**, passport number, **passport expiry date**.
- FR-5 (M). **Nationality is a searchable list of ALL countries** (full ISO 3166-1 list, 249 entries). Typing filters instantly by name, demonym or code ("ken", "Kenyan", "KE"). No restricted subset.
- FR-6 (M). The system flags **fee-exempt** nationalities automatically. The list is editable by an admin.
- FR-6a (M). Uganda is not selectable as nationality. A dual national records the passport they entered Uganda on.
- FR-6b (M). A student record is matched to a sign-in by student number. Staff can import existing students by CSV (P2); a student who signs up without a matching record is placed in "Awaiting verification" until an officer confirms them.
- FR-6c (M). Passport warning: if the passport expires before, or within 6 months after, the pass expiry date, the student and staff see a warning.
- FR-6d (P2). A student who graduates or leaves is marked inactive; reminders stop and the retention clock starts (section 7).

### 6.3 Document Upload (images only)
- FR-7 (M). Only image uploads are allowed (JPEG, PNG, HEIC/HEIF, WebP as input). PDFs and other types are rejected on the phone and on the server, with a message telling the student how to take a photo instead.
- FR-8 (M). **All images are compressed on the phone before upload**: resized to a maximum of 1600 px on the long edge, converted to JPEG, targeting 150 to 400 KB, with location and camera metadata removed.
- FR-9 (M). Reject images that are too small to read (below 800 px on the long edge). Warn, and let the student retake, when an image looks blurry or too dark (checked on the phone).
- FR-10 (M). Show a preview before submitting, with "Retake" and "Use this photo".
- FR-11 (M). Checklist view with per-document status: Missing, Uploaded (under review), Approved, Rejected (with reason).
- FR-12 (M). The admission letter requires two images (page 1 and page 2).
- FR-13 (M). Exam results are required only if the student is marked "continuing".
- FR-14 (M). Students can use the camera or the gallery on their phone.
- FR-15 (M). Files are stored privately and only shown through short-lived signed links.
- FR-15a (M). A re-upload keeps the previous version (marked superseded) for staff; the student sees only the latest one.
- FR-15b (P2). If the connection drops, the upload is retried automatically when the phone is back online.

### 6.4 Pass Records and Renewal Cases
- FR-16 (M). Each student can have many **pass records** over time: pass type, issue date, **expiry date**, duration (3, 6 or 12 months), fee status (paid, unpaid, exempt) and verification.
- FR-17 (M). The student enters the expiry date from the visa page; an officer verifies it against the photo. Unverified dates are shown as "Not verified".
- FR-18 (M). Two separate statuses are shown together:
  - **Pass validity** (computed from dates every day): No record, Valid (more than 90 days), Watch (31 to 90 days), Urgent (0 to 30 days), Expired.
  - **Renewal case** (set by the workflow): Not started, Documents pending, Under review, Ready to submit, Submitted to immigration, Renewed, Closed.
- FR-19 (M). Validity is recalculated every day in the Africa/Kampala time zone, so badges and filters are always current.
- FR-20 (M). Marking a case "Renewed" requires the new expiry date; it creates a new current pass record and archives the previous one. Full history is kept.
- FR-21 (M). Overstay calculator: for an expired pass with no renewal, show the days overstayed and the estimated penalty (days × USD 20). A pass is valid up to and including its expiry date; the first overstay day is the day after.

### 6.5 Staff Review
- FR-22 (M). Review queue of photos awaiting review, oldest first, with how long each has waited.
- FR-23 (M). Image viewer with zoom, rotate and side-by-side compare with the previous version.
- FR-24 (M). Approve or reject each photo; a rejection needs a reason (from a list plus optional text), and the student is emailed straight away.
- FR-25 (M). Bulk actions: approve all photos for a student, send a reminder to selected students.
- FR-26 (M). Staff can add internal notes to a student record (never visible to the student).
- FR-26a (M). Undo for approve/reject within 8 seconds.

### 6.6 Staff Dashboard
- FR-27 (M). **Expiry runway**: every international student in one bar, grouped Expired / 0–30 / 31–60 / 61–90 / over 90 days / no record. Each group opens the filtered student list. Beneath it: photos waiting for review (and the oldest wait), students expiring within 30 days with no case started, reminder emails sent today against the daily cap.
- FR-28 (P2). Charts: expiries by month, students by nationality, case status split, average review time.
- FR-29 (M). **Student table with global search** (name, student number, email, passport name, nationality) and filters: nationality (all countries), programme, year, validity, case status, expiry range, fee status, fee-exempt flag, documents incomplete.
- FR-30 (M). Sortable columns, saved filters, pagination and column visibility.
- FR-31 (M). Student detail page: profile, documents gallery, pass history timeline, reminders sent, notes, audit trail.
- FR-32 (M). "Action needed" list: expired with no case submitted, 30 days or less with no case started, rejected documents not re-uploaded for 7 days, passport expiring before the pass.
- FR-33 (P2). Export the filtered list to Excel/CSV and a printable PDF report with the university letterhead.
- FR-34 (P2). Admin settings: reminder schedule, fee-exempt countries, fee and penalty amounts, document types, email templates, academic intakes, allowed email domains, staff accounts.
- FR-35 (M). Audit log of every sensitive action (view of a document, approve, reject, edit, export, delete, sign-in), which cannot be edited by anyone.

### 6.7 Notifications and Automation
- FR-36 (P2). A daily job recalculates validity at 06:00 Africa/Kampala.
- FR-37 (P2). Student reminders at 90, 60, 30, 14 and 7 days before expiry and on the expiry day, then weekly while expired. If a day is missed (for example the job failed), the next run sends only the most recent missed reminder, never a burst of old ones. Reminders stop once a case is "Submitted" or "Renewed" (configurable).
- FR-38 (M). Event emails: document rejected, document approved, all documents approved, case submitted, pass renewed.
- FR-39 (P2). Staff daily digest: students expiring within 30 days with no case, expired students, photos waiting more than 48 hours.
- FR-40 (P2/P3). Channels: email (required); SMS or WhatsApp (**Phase 3**). A reminder log is kept per student.
- FR-40a (M). All system emails are sent with the sender name **Visa Updates** from `visaupdates@ashelycole.dev` during the pilot, with replies going to `dos@cavendish.ac.ug`. The sender is configuration only, so it can change to a `cavendish.ac.ug` address without code changes.
- FR-40b (M). Emails are delivered through Resend (SMTP). Sending is prioritised: (1) sign-in codes, (2) rejection and event emails, (3) reminders, (4) digests. A daily cap protects the plan limit; anything over the cap is sent first thing the next day. A paid plan is required before full rollout (risk R3).
- FR-41 (P2). Email templates are editable by the admin, with a preview and a test send.
- FR-41a (M). Every email uses the university's branded template (navy header with the crest, plain-text alternative).

### 6.8 Reports
- FR-42 (P2). Reports: expiring list, expired list, renewals completed, students by nationality, overstay exposure (total estimated penalties), rejection reasons, average review time.

### 6.9 Brand, Accessibility and Language
- FR-43 (M). The interface follows `brand-ui.md`: Cavendish navy `#213769` and crest silver, Montserrat headings and Roboto body text, and the crest on navy surfaces only.
- FR-44 (M). Meets **WCAG 2.2 AA**: text contrast at least 4.5:1, status shown with words as well as colour, full keyboard use for staff screens, visible focus.
- FR-45 (M). Plain English for readers who use English as a second language; every error says what happened and how to fix it.

## 7. Non-Functional Requirements

| Area | Requirement |
|---|---|
| Performance | Staff dashboard loads in under 2 s for 5,000 students; student home screen is interactive in under 3 s on a low-end Android phone over 3G; a compressed photo uploads in under 3 s on 4G |
| Page weight | Student pages under 200 KB of JavaScript (compressed) on first load |
| Storage efficiency | Average stored image 400 KB or less |
| Availability | 99.5% uptime during term time |
| Security | HTTPS only, private storage, signed links of 5 minutes or less, role-based access, rate limiting, audit log, staff session timeout |
| Privacy | Uganda Data Protection and Privacy Act, 2019 and its 2021 Regulations: consent notice, purpose limitation, data minimisation, registration with the Personal Data Protection Office (PDPO), a named data protection contact, and a retention policy (documents deleted, and the record archived, 12 months after the student leaves) |
| Data location | Data is hosted outside Uganda (EU region; see TECHNICAL-DESIGN.md). The consent notice says so, and the university confirms this is acceptable under section 19 of the Act (open question 2) |
| Accessibility | WCAG 2.2 AA; mobile first; usable on low-end Android phones; light and dark mode; 200% text zoom without loss |
| Reliability | Daily database backups with point-in-time restore; the scheduler is idempotent, so reminders are never sent twice |
| Auditability | Every change attributable to a user and a timestamp; audit log append-only |
| Localisation | English; dates as DD/MM/YYYY in tables and inputs and "22 Jan 2027" in text; time zone Africa/Kampala (EAT, UTC+3) |
| Browser support | Last two versions of Chrome (Android and desktop), Safari (iOS 16+), Edge, Firefox; works on Android Go devices |

## 7.1 Technology Constraints

- Web app (Next.js PWA) hosted on Vercel.
- **Neon** for the database (Postgres), authentication (Neon Auth, managed Better Auth) and private image storage (Neon Object Storage, S3-compatible), in the `aws-eu-central-1` (Frankfurt) region.
- **Resend (SMTP)** for sign-in codes, reminders and notifications, sender "Visa Updates".
- Images are compressed in the browser before upload; only JPEG images are stored.
- Full technical detail is in `TECHNICAL-DESIGN.md`; visual detail in `../DESIGN.md` and `brand-ui.md`.

## 8. Success Metrics

| Metric | Target | How it is measured |
|---|---|---|
| Passes expired with no reminder sent | 0 | Reminder log vs. pass records |
| International students with a profile and a current pass record | 100% within one semester of launch | Student table vs. the registrar's list |
| Photos rejected for quality | Under 5% after the first month | Rejection reasons report |
| Average review time | Under 48 hours | Upload to decision timestamps |
| Cases submitted at least 30 days before expiry | 80% by the second semester | Case submitted date vs. expiry date |
| Overstay penalties | Trending to zero | Overstay exposure report |
| Email delivery | Over 98% delivered, under 1% marked as spam | Resend dashboard |

Baseline: before launch, the office records how many students it currently tracks and how many overstayed in the last 12 months, so improvement can be shown.

## 9. Release Plan

| Phase | Scope | Target |
|---|---|---|
| **MVP (5 weeks)** | Branded sign-in, profile with all nationalities, compressed image upload and checklist, staff review, pass records and renewal cases, expiry runway and student table with search and filters, event emails, audit log | Pilot with the Dean's office and about 20 students |
| **Phase 2 (3 weeks)** | Daily job and automated reminders, staff digest, CSV import, exports and PDF reports, settings, editable templates, offline upload retry, paid email plan | Full rollout for the next intake |
| **Phase 3** | SMS/WhatsApp, OCR of the expiry date, TOTP 2FA for staff, advanced reports, immigration appointment tracking | Later |

## 10. Acceptance Criteria (core flows)

1. **Upload:** On a low-end Android phone, a student photographs their passport page; the photo is compressed to 400 KB or less and 1600 px or less on the long edge, the preview shows, and after "Use this photo" the checklist shows "Under review" within 5 seconds on 4G. Choosing a PDF shows the PDF message and uploads nothing.
2. **Review:** An officer opens the oldest photo in the queue, rejects it with the reason "Blurry"; the student receives an email within 2 minutes and the checklist shows the reason and a "Retake photo" button.
3. **Status:** A pass expiring on 31/12/2026 shows "Urgent, 21 days left" on 10/12/2026, "Expires today" on 31/12/2026, and "Expired 1 day ago" with an estimated USD 20 penalty on 01/01/2027.
4. **Reminders:** Running the daily job twice on the same day sends each due reminder once only; a pass that crossed both the 60-day and 30-day thresholds while the job was down receives only the 30-day reminder.
5. **Access:** A student cannot open another student's document link, even with a guessed ID; every document view by staff appears in the audit log.

## 11. Risks and Mitigations

| # | Risk | Mitigation |
|---|---|---|
| R1 | Students upload blurry or fake images | Quality checks on the phone, preview step, staff check against the original when the student visits |
| R2 | Email lands in spam | Verified sending domain with SPF, DKIM and DMARC (ashelycole.dev for the pilot, later the university's domain); clear "[Visa Updates]" subjects; branded but simple HTML with a plain-text part; SMS as a backup in Phase 3 |
| R3 | The free email plan (100 a day) is exceeded, especially by sign-in codes at the start of term | Priority queue (sign-in codes first), daily cap, staggered reminders; move to a paid Resend plan before full rollout |
| R4 | Sensitive passport data leaks | Private storage, signed links, role-based access, audit log, minimal retention, no passport number in emails or on the pass card |
| R5 | Low adoption by students | Mobile-first, university-branded UI; reminders; announcement by email, notice board and orientation |
| R6 | Existing records are only on paper or in email | CSV import and a one-time onboarding drive |
| R7 | Mistyped expiry dates | Officer verification; "Not verified" label; OCR later |
| R8 | Staff accounts without 2FA are compromised | Passwordless email codes to the university mailbox, admin-created accounts only, short sessions, rate limiting, audit log; university SSO (Google or Microsoft) preferred; TOTP in Phase 3 |
| R9 | Unauthorised use of the university crest | Written approval from the Marketing and Communications office before launch |
| R10 | The immigration fee or penalty changes | Amounts are settings, not code; the office reviews them each semester |
| R11 | Data hosted outside Uganda is challenged | Disclosure in the consent notice; confirm with the university's legal office or the PDPO; keep the design portable to another region |

## 12. Open Questions

1. When will university IT verify a `cavendish.ac.ug` sending domain (for example `visaupdates@cavendish.ac.ug`) so the pilot sender on `ashelycole.dev` can be replaced?
2. Is hosting student data in the EU (Frankfurt) acceptable to the university under section 19 of the Data Protection and Privacy Act, and has the university registered with the PDPO as a data controller?
3. Which staff may see passport images, and is 12 months after leaving the right retention period?
4. Who owns hosting and the budget after the pilot (Resend paid plan, Neon, Vercel)?
5. Does the office want SMS/WhatsApp before Phase 3?
6. The East African Community now has eight members, including the **DR Congo** (joined 2022) and **Somalia** (joined 2024). The office notice lists only five fee-exempt countries. Are Congolese and Somali students also fee exempt?
7. What is the exact student email domain (for example `@cavendish.ac.ug` or a separate student subdomain), and does the university use Google Workspace or Microsoft 365 for staff accounts?
8. Should students also be reminded to register with immigration within their first weeks of arrival (new students)?
9. Can the office get the official logo files and brand guidelines from Marketing and Communications?

## 13. Sources

- Office notice from the Dean of Students (document list and business rules).
- Directorate of Citizenship and Immigration Control, Student Pass page (immigration.go.ug): passes of 3, 6 and 12 months.
- Uganda Citizenship and Immigration Control fees schedule, gazetted February 2021: illegal stay USD 20 per day.
- Press reports (Nile Post, Daily Monitor, 2022): USD 100 student pass fee; EAC students exempt from the fee but required to register.
- Data Protection and Privacy Act, 2019 and the Data Protection and Privacy Regulations, 2021.
- Cavendish University Uganda website (cavendish.ac.ug), 2024 theme: colours, typefaces, logo.
- Neon documentation (Neon Auth plugin support, Object Storage regions), checked December 2026.
