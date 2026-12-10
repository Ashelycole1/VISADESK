# Plan 5: Passes, Cases and Staff Workspace

**Goal:** Pass records with verification and history, renewal cases that move with the documents, and the staff workspace: overview (runway, action needed), triage queue with filters and reminders, student detail, expiry calendar and Ctrl+K search.

**Spec:** `docs/PRD.md` FR-16 to 21, 25 (reminders, moved from Plan 4), 27, 29 to 32; `docs/TECHNICAL-DESIGN.md` section 7.

## Global Constraints
- Validity comes only from the `student_status` view (Kampala date); a pass is valid through its expiry day.
- Case: opened by the student's first upload or by staff; documents_pending → under_review (all required sent) → ready (all approved) automatically; submitted needs a date; renewed needs the new expiry and creates the new current pass, archiving the old; closed needs a reason.
- Student enters the expiry from the visa page; it shows "Not verified" until an officer verifies it.
- Action needed (FR-32): expired with no case submitted; 30 days or less with no case started; rejected photo not re-sent for 7 days; passport ending before the pass (+6 months).
- Runway groups (FR-27): Expired, 0–30, 31–60, 61–90, over 90, No record.
- Emails: `case_submitted`, `renewed`, `reminder` (manual, priority 2).

## Tasks
1. Case and runway rules (`src/domain/cases/rules.ts`). Tests first.
2. Passes (`src/server/passes/passes.ts`): student entry, staff record, verify, history.
3. Cases (`src/server/cases/cases.ts`): open, sync from documents, submit, renew, close; emails.
4. Workspace queries (`src/server/students/workspace.ts`): student list with search, filters, sort, pages; detail; overview data; calendar month; reminders.
5. Pages: overview, triage queue, student detail, student "My pass", expiry calendar, Ctrl+K.

## Rulings
- Saved filters (FR-30): the filters live in the URL, so a filtered view can be bookmarked and shared; named saved filters wait for Phase 2.
- Column visibility (FR-30): deferred to Phase 2; the table keeps the essential columns.
