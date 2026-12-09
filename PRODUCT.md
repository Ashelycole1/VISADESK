# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Prototype: a single static HTML/CSS/JS file (`prototype/index.html`) that opens by double-clicking, for showing the Dean's office. The production app is Next.js + Tailwind + shadcn/ui on Neon, as specified in `docs/TECHNICAL-DESIGN.md`.

## Users

- **Dean of Students and system admins (primary for the staff home screen):** oversee compliance for every international student, manage staff and settings, and report upward. They open the app to answer "are we in control, where is the risk, what do I need to sign off or escalate?"
- **Visa officers (Dean of Students staff):** daily working users. They triage who needs action, review document photos, record submissions to immigration and renewals, and send reminders.
- **International students:** on low-end Android phones, often on mobile data, English often a second language. They need to know what to do next and upload photos of their documents.

## Product Purpose

Replace the email-and-spreadsheet student pass process at the Dean of Students office with one system, so no international student's pass expires unnoticed and no one pays the USD 20/day overstay penalty because they applied late. Success: zero unnoticed expiries, every student with a current record, review within 48 hours.

## Positioning

It is the university's own compliance desk, not a generic case tool: it knows the Ugandan student pass rules (3/6/12-month passes, USD 100 fee, EAC fee exemptions, USD 20/day overstay), the exact document checklist from the office notice, and computes each student's days left every day.

## Operating Context

- Staff work at office desktops (mostly Windows, office lighting), with the student's physical documents sometimes on the desk to compare against photos.
- The Dean reviews status periodically and prints or exports reports for university management.
- Students use the app on phones in daylight, on slow connections, and photograph paper documents.
- Communication with students is by university email; the sender is "Visa Updates".

## Capabilities and Constraints

See `docs/PRD.md` (requirements v1.1) and `docs/TECHNICAL-DESIGN.md` (technical design v1.1). Key features for the staff UI: management overview, triage queue with a side panel to act in place, command search (Ctrl+K), expiry calendar, Dean reports (compliance rate, overstay exposure, nationality breakdown, printable). Images only (no PDFs). Dates DD/MM/YYYY, time zone Africa/Kampala.

## Brand Commitments

- Cavendish University Uganda identity: navy `#213769` and **white** as the dominant pair (the user explicitly prefers white over grey grounds), crest silver as a secondary.
- Crest and wordmark from cavendish.ac.ug, placed on navy; official files and approval to be obtained from the university's Marketing and Communications office.
- University typefaces Montserrat (headings) and Roboto (body) as used on cavendish.ac.ug.
- Sender name "Visa Updates"; product name "Visa Desk".
- The user rejected the first prototype as generic and too grey; work must look professional and specific to this product.
- **Standing preference (confirmed 10 Dec 2026):** no themed metaphors (boarding passes, stamps, ceremonies, maps were all rejected as gimmicky). The product should look like a premium professional app: the polish of **Stripe and Notion**, the directness of **mobile money apps (MTN MoMo, Airtel Money)** (big obvious actions, one clear next step), and unmistakably **Cavendish** (crest, navy, white). Users are non-technical; the UI must simplify their work.

## Evidence on Hand

- Logo files: `prototype/assets/cuu-logo.svg`, `prototype/assets/cuu-crest.svg`, `prototype/assets/cuu-crest-180.png` (from the university website).
- No real student data: all names, numbers and figures in the prototype are synthetic and must be labelled as sample data.
- No testimonials, metrics or approvals exist; none may be invented.

## Product Principles

1. Days left is the unit of truth: every screen answers "how long until this pass expires, and what happens next?"
2. Act where you look: staff should be able to resolve an item from the list they found it in.
3. Official and calm: it must read as the university's own service, never as a startup tool or a threat.
4. Built for the weakest phone and the busiest officer: fast, legible and keyboard-friendly.

## Accessibility & Inclusion

WCAG 2.2 AA. Status always shown in words, not colour alone. Plain English for second-language readers. Student screens usable at 360 px wide with 48 px touch targets; staff screens fully keyboard operable.
