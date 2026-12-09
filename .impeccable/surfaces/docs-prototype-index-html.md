---
version: 1
slug: "docs-prototype-index-html"
primary_target: "docs/prototype/index.html"
related_targets: []
---

# Surface brief: Visa Desk prototype (staff management + student portal)

Scope: `docs/prototype/index.html`, one static file. Mode: Operate. Primary users of the staff home: the Dean of Students and system admins; visa officers use the same shell. Student portal: mobile, low-end Android. Users are non-technical.

Must include: management overview, triage queue with side panel acting in place, command search (Ctrl+K), expiry calendar, Dean reports (compliance, overstay exposure, nationality, printable), student portal started fresh. All data synthetic and labelled as sample.

## Direction contract

THESIS: The category standard executed at Stripe/Notion polish with mobile-money directness: every screen opens on one plain sentence of what needs doing and a big button that does it. Refuses themed metaphors and the KPI-card wall.

OWN-WORLD: Pure white work surfaces; Cavendish navy #213769 owns the sidebar shell with the full crest lockup; crest silver for hairlines on navy. Montserrat 700 for headings, Roboto for everything else, tabular figures. Hairline borders, one soft shadow for floating layers, 8 px radius controls, red/amber/green only for pass state. Signature move: the "Needs you today" action list, full-width rows each with one plain sentence and one large navy action button.

STORY: The Dean sees at a glance whether the office is in control, knows the three things that need them, and acts with one click; officers triage from the queue and resolve a student in the side panel without leaving the list; students see one sentence and one button.

FIRST VIEWPORT: Navy sidebar left (crest lockup, 6 items, counts). Top bar: Ctrl+K search. Main: "Good morning, Dean" + one-sentence status; "Needs you today" list of 3 action rows with buttons; below, a compliance trend chart beside expiries-by-month, then pipeline row. Primary action: the first row's button.

FORM: Canon (category standard), chosen after two re-rolls; benchmarks Stripe, Notion, MTN MoMo. seed:c7776e40f5952bbd

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
