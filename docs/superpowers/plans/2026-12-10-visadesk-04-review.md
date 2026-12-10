# Plan 4: Staff Review and Event Email

**Goal:** Staff review each uploaded photo (oldest first), approve or reject it with reasons, can undo within 8 seconds, and the student is emailed through a capped, prioritised outbox in the Visa Updates template.

**Spec:** `docs/PRD.md` FR-22 to 26a, 38, 40a, 40b, 41a; `docs/TECHNICAL-DESIGN.md` section 9; `docs/brand-ui.md` ReviewViewer and Toast; prototype "Review photos".

## Global Constraints
- Reasons (prototype): Blurry, Page cut off, Wrong document, No stamp, Out of date, Too dark; plus optional text. A rejection needs at least one reason.
- Emails: From `MAIL_FROM_NAME <MAIL_FROM_ADDRESS>`, Reply-To `MAIL_REPLY_TO`; subject starts "[Visa Updates]"; navy header with crest; plain-text part; never a passport number or image.
- Outbox priority: 1 events, 2 reminders, 3 digests; `EMAIL_DAILY_CAP` per Kampala day; over the cap waits for the next day.
- Undo: decision emails are queued with `not_before = now() + 10 s`; undo within 8 s restores `uploaded` and deletes the unsent emails.
- Only `uploaded` documents can be decided; superseded ones never.

## Tasks
1. **Rejection reasons** (`src/domain/documents/review.ts`): `REJECT_REASONS`, `rejectionText(codes, note)`. Tests first.
2. **Review server** (`src/server/documents/review.ts`): `reviewQueue`, `reviewDetail`, `decide`, `undoDecision`, `approveAll`, `addNote`, `listNotes`. PGlite tests.
3. **Mail** (`src/server/mail/`): templates `doc_rejected`, `doc_approved`, `all_approved`; `enqueue`, `drainOutbox(exec, send, {cap, now})`; Nodemailer transport; `/api/cron/outbox` guarded by `CRON_SECRET`. Tests with a fake sender.
4. **Review photos page**: queue + viewer (zoom, rotate, compare with previous version), reason chips, Approve / Reject with reason, 8 s undo toast, keys A X J K + − R, approve all for this student, office notes.

## Rulings
- "Send a reminder to selected students" (FR-25) needs the triage list: moved to Plan 5.
- React Email is replaced by small string templates with escaping: same output (HTML + text), no extra build step.
