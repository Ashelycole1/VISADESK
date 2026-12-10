---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: []
---

# Surface brief: Visa Desk landing page

Scope: `src/app/page.tsx` (signed-out visitors at `/`; signed-in people are sent to their own home). Mode: Persuade. Build path: code-led.

Audience: international students on low-end Android phones (English often a second language) and Dean of Students staff. Job: understand what Visa Desk is and the rules that make it matter, then sign in. Action: the single "Sign in" (one sign-in for everyone; the account opens the right app). Proof: the office's own rules (USD 20 a day overstay, USD 100 fee for 3, 6 or 12 months, fee-exempt East African nationalities, reminder schedule) and the four real steps. Constraints: DESIGN.md (white-led, navy, no themed metaphors such as stamps or tickets, no eyebrows or all-caps labels, status in words), 360 px phones, 48 px targets.

## Direction contract

THESIS: The page is the Dean of Students office speaking plainly: an official notice with the rules and the steps, not a product pitch. It refuses the SaaS hero with feature cards and stock photos.

OWN-WORLD: White page, navy masthead band carrying the crest and wordmark, ink type on white, a two-column notice grid (left column: short Montserrat headings; right: plain facts with tabular figures), hairline rules between notice sections, one navy action button repeated at top and bottom.

STORY: The visitor learns that a lapsed pass costs USD 20 every day, that Visa Desk reminds them and takes their document photos from the phone, sees the four steps, and signs in. Staff see that the same sign-in opens their workspace.

FIRST VIEWPORT: Navy masthead (crest left, "Sign in" right). Below on white: the Montserrat headline "Keep your student pass current." at 40-56 px, then one sentence naming the Office of the Dean of Students as the sender, and the navy "Sign in" button directly under it; on phones the first rule row ("Overstay: USD 20 every day") starts above the fold.

FORM: Official notice, position 5 of 6 on my ordered list; seed: seed:84ad7afa4d93aa73 (surface roll).

ADAPTATIONS (after finish review): The cost-of-lateness table sits beside the headline on desktop and right under the action on phones, as the page's primary proof; it is an unboxed table under a navy rule, not a tinted card. A "What to get ready" document list follows the steps (product truth from src/domain/policy.ts). The page closes with an "issued by" sign-off from the Office of the Dean of Students.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
