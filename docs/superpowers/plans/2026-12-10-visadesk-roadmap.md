# Cavendish Visa Desk: Build Roadmap

**Specs:** `docs/PRD.md` (v1.1: what), `docs/TECHNICAL-DESIGN.md` (v1.1: how), `docs/DESIGN.md` (visual system), `docs/prototype/index.html` (clickable reference). Where the docs differ on the look, `docs/DESIGN.md` and the prototype win: no pass card, no expiry runway bar. The overview is greeting + urgent box + "Needs you today".

The MVP (PRD section 9, about 5 weeks) is split into six plans. Each one ends with working, tested software and is written in full only when the previous one is merged, so later plans can use the real interfaces.

| # | Plan | Delivers | PRD | Depends on |
|---|---|---|---|---|
| 1 | **Foundation** ([plan](2026-12-10-visadesk-01-foundation.md)) | Next.js app, Cavendish tokens and shells, full database schema + live status view, seeds, Neon provisioning, email-code sign-in, roles, audit log | FR-1, 2, 3, 19, 35, 43, 44 (base) | – |
| 2 | Student onboarding and profile | Consent notice, profile form, all-countries combobox, fee-exempt flag, Uganda blocked, "Awaiting verification", passport warning, profile and settings screen | FR-4 to 6c, privacy notice | 1 |
| 3 | Documents and image pipeline | Camera/gallery capture, on-phone compression and quality checks, signed upload, server verification, checklist, versions | FR-7 to 15a | 1, 2 |
| 4 | Staff review and event email | Review queue and viewer, approve/reject with reasons, 8 s undo, bulk approve, notes; mail transport, outbox with priority and cap, branded templates, event emails | FR-22 to 26a, 38, 40a, 40b, 41a | 3 |
| 5 | Passes, cases and staff workspace | Pass records, renewal cases, overstay calculator; overview (urgent box, Needs you today, pipeline), triage queue with side panel, student detail, Ctrl+K, expiry calendar, action-needed rules | FR-16 to 21, 27, 29 to 32 | 1, 4 |
| 6 | Hardening and pilot release | Security headers and CSP, rate limits, staff 8 h idle timeout, PWA, Sentry, axe in CI, Playwright runs of the five PRD acceptance flows on mobile + 3G, Vercel production deploy | NFRs, PRD section 10 | 1 to 5 |

**Phase 2 (about 3 weeks, after the pilot):** daily job and reminders (latest-threshold logic), staff digest, CSV import, exports, PDF reports with the trend chart, settings UI, editable templates, offline upload retry. Planned after Plan 6 ships.

## Decisions needed before or during Plan 1

These come from PRD open questions and block specific tasks. Nothing else waits on them.

1. **Student email domain** (blocks the Plan 1 sign-in test with real students): staff use `cavendish.ac.ug`; do students use `students.cavendish.ac.ug`? The allow-list accepts subdomains, so either works, but IT must confirm.
2. **Google Workspace or Microsoft 365** for staff SSO (FR-2a): add it once IT confirms the tenant; email codes work without it.
3. **Resend domain** `ashelycole.dev` verified (SPF, DKIM, DMARC) before Neon Auth can send codes from "Visa Updates".
4. **Logo use** approved by Marketing and Communications before anyone outside the office sees the app.
5. **Data stored in the EU** (Frankfurt) accepted under section 19 of the Data Protection and Privacy Act; needed before real student data, not before building.
