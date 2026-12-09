# Brand and UI Specification: Cavendish Visa Desk

**Version:** 1.0 | **Date:** 10 December 2026
**Related:** PRD.md (what we build), TECHNICAL-DESIGN.md (how it is built), DESIGN.md (visual system), `prototype/index.html` (clickable visual reference)

This document defines how Visa Desk looks, reads and behaves. Every colour, typeface and logo rule here comes from Cavendish University Uganda's live identity (the 2024 website theme at cavendish.ac.ug), so the system looks like an official university service rather than a third-party tool.

> **Brand approval.** The crest and wordmark belong to Cavendish University Uganda. Before the pilot goes live, the Dean of Students office should get written approval for their use from the university's Marketing and Communications office, and ask for the official master files (vector logo, Pantone/CMYK values, brand guidelines PDF). The values below were extracted from the public website and should be swapped for the official ones if they differ.

---

## 1. Brand research summary

| Element | Finding | Source |
|---|---|---|
| Primary colour | Cavendish Navy `#213769`: the most-used colour in the site theme (54 uses) and the shield fill in the logo | `CUU_wp_2024` theme CSS, `logo.svg` |
| Deep shade | `#121E38` (footer and dark surfaces), `#1B3A6A` (hover states) | theme CSS |
| Secondary | Crest Silver `#BCBEC0`, Pale Silver `#D1D3D4`, Steel `#808285`, Mist `#E6E7E8`: the silver tones of the lions, shield and wordmark | `logo.svg` |
| Typefaces | **Montserrat 700** for headings, **Roboto 400/700** for body text | site's Google Fonts request |
| Logo | Horizontal lockup: shield with "CU" monogram, two rampant lions as supporters, an open book at the base, "EDUCARE MUNDUM" ribbon, and the stacked wordmark "CAVENDISH / UNIVERSITY / UGANDA" | `logo.svg` (70 x 25 mm artboard) |
| Crest-only mark | Square crest on navy (used for the app icon) | `apple-touch-icon.png` |
| Motto | *Educare Mundum*: "Educate the World" | crest ribbon, university profile |
| Commonly cited colours | "Blue and white" | university directory listings |

The crest and wordmark are silver and navy and are drawn to sit **on navy**. On a white background the silver wordmark is too faint (about 1.9:1), so the logo is placed on navy surfaces: the student portal header, the staff sidebar, the sign-in panel and email headers.

## 2. Design principles

1. **Official, not corporate.** It should feel like the university's own desk: navy and silver, the crest, calm and plain language. No stock imagery, gradients used as decoration, or mascots.
2. **Dates are the product.** Everything serves one question, "how many days until this pass expires, and what do I do now?" Days left and expiry dates are always the largest, clearest thing in view.
3. **One bold element: the pass card.** The student's status card is modelled on a travel document: navy, a fine silver guilloche pattern, and a machine-readable-style strip. It is the only decorative element; everything around it stays quiet.
4. **Low-end Android first.** A 360 px wide screen, a slow 3G/4G connection, bright outdoor light, and thumbs. Large touch targets, high contrast, little JavaScript on student pages.
5. **Status by text, not colour alone.** Every status shows a word ("Expired", "12 days left") alongside its colour, so it works for colour-blind users and in greyscale printouts.

## 3. Colour tokens

### 3.1 Brand

| Token | Hex | Use |
|---|---|---|
| `--cuu-navy` | `#213769` | Primary brand, primary buttons, links, sidebar, headers |
| `--cuu-navy-deep` | `#121E38` | Pass card base, dark surfaces, footer |
| `--cuu-navy-hover` | `#1B3A6A` | Hover/pressed state of navy elements |
| `--cuu-navy-50` | `#EEF1F8` | Selected rows, active nav on light surfaces, info wash |
| `--cuu-silver` | `#BCBEC0` | Crest silver: borders on navy, guilloche lines, dividers on dark |
| `--cuu-silver-pale` | `#D1D3D4` | Text and icons on navy (7.7:1 on navy) |
| `--cuu-steel` | `#808285` | Decorative only; never body text |
| `--cuu-mist` | `#E6E7E8` | Hairline borders on light surfaces |

### 3.2 Neutrals (light theme)

| Token | Hex | Use |
|---|---|---|
| `--paper` | `#F5F6F8` | App background (a cool grey matched to the navy, not cream) |
| `--surface` | `#FFFFFF` | Cards, tables, sheets |
| `--ink` | `#161B2E` | Primary text (navy-tinted near-black) |
| `--ink-muted` | `#5B6170` | Secondary text (6.2:1 on white) |
| `--line` | `#E1E4EA` | Borders, table rules |

### 3.3 Status (each pair checked for 4.5:1 or better)

The status scale follows the expiry runway: green, then amber, orange and red as the expiry date gets closer. Blue (not navy) marks staff work in progress so it is never confused with the brand colour.

| Status | Text | Background | Contrast | Badge label |
|---|---|---|---|---|
| Valid (more than 90 days) | `#1E6B3F` | `#E5F3EA` | 5.7:1 | "Valid" |
| Watch (31 to 90 days) | `#7A4E00` | `#FFF3D1` | 6.5:1 | "Expires in 64 days" |
| Urgent (0 to 30 days) | `#A3400B` | `#FDEADB` | 5.5:1 | "12 days left" |
| Expired / overstay | `#A61B1B` | `#FCE8E6` | 6.4:1 | "Expired 9 days ago" |
| Under review / submitted | `#0B5577` | `#E2F0F7` | 7.0:1 | "Under review" |
| Not started / no record | `#4D5160` | `#ECEDF0` | 6.7:1 | "Not started" |
| Fee-exempt (EAC) | `#213769` | `#EEF1F8` | 10.5:1 | "Fee exempt" (shown in addition to the status) |

Solid red `#B42318` with white text (6.6:1) is used only for the overstay penalty banner.

### 3.4 Dark theme

| Token | Hex |
|---|---|
| `--paper` | `#0E1626` |
| `--surface` | `#16213A` |
| `--ink` | `#E7EAF2` (15:1) |
| `--ink-muted` | `#A9B1C4` |
| `--link` / primary on dark | `#9DB4E8` (7.7:1 on surface) |
| Status text | Same hues, lightened: valid `#7BD3A0`, watch `#F2C46B`, urgent `#F59A63`, expired `#F28B82`, review `#7CC4E6` on a 16% tint of the hue |

Dark mode follows the device setting, with a manual override in Settings. The pass card is navy in both themes.

## 4. Typography

| Role | Typeface | Size / line-height | Weight | Notes |
|---|---|---|---|---|
| Display (days-left figure) | Montserrat | 56/56 mobile, 64/64 desktop | 700 | Tabular figures (`font-variant-numeric: tabular-nums`) |
| H1 (page title) | Montserrat | 24/30 | 700 | Sentence case |
| H2 (section) | Montserrat | 18/24 | 700 | |
| H3 (card title) | Roboto | 16/22 | 700 | |
| Body | Roboto | 16/24 | 400 | Never below 16 px on student screens (also stops iOS zooming into inputs) |
| Small / meta | Roboto | 14/20 | 400 | Staff tables may use 14 px |
| Data (dates, IDs, days) | Roboto | inherit | 500 | Tabular figures so numbers line up in columns |
| Pass strip | Roboto Mono | 12/16 | 500 | Only inside the pass card's machine-readable strip |

Rules:
- Sentence case everywhere. No all-caps labels, except the motto ribbon inside the crest artwork itself.
- Dates are always written `22 Jan 2027` in running text and `22/01/2027` in tables and inputs (DD/MM/YYYY, per the PRD). Never `01/22/2027`.
- Load only Montserrat 700, Roboto 400/500/700 and Roboto Mono 500, self-hosted through `next/font` (no request to Google at runtime, which also avoids sending student IP addresses to a third party).

## 5. Spacing, shape and elevation

- **Spacing scale (px):** 4, 8, 12, 16, 24, 32, 48, 64. Student screens use 16 px side padding; staff pages 24 px.
- **Radius depends on hierarchy, not one value everywhere:** pass card 16 px; sheets and dialogs 12 px; cards and inputs 8 px; badges and chips 999 px (pill); table cells 0.
- **Elevation:** surfaces are separated by `--line` borders, not shadows. Only two shadows exist: the pass card (`0 12px 32px -12px rgba(18,30,56,.45)`) and floating layers such as menus and dialogs (`0 8px 24px rgba(18,30,56,.18)`).
- **Touch targets:** at least 48 x 48 px on student screens, 40 px on staff screens.
- **Breakpoints:** 360 (base), 600, 900, 1200, 1440. Student portal content is capped at 560 px wide; the staff app is fluid with a 240 px sidebar from 900 px up, and a bottom bar below it.

## 6. Logo usage in the product

| Place | Asset | Treatment |
|---|---|---|
| Staff sidebar (top) | Horizontal lockup | On `--cuu-navy`, 36 px tall, followed by "Visa Desk" in Montserrat 700, white, after a 1 px silver divider |
| Student header | Crest only | 32 px, on navy, with the "Visa Desk" title |
| Sign-in page | Horizontal lockup | 48 px tall on a full-height navy panel |
| PWA icon / favicon | Square crest on navy | 192, 512 and maskable 512 (with 20% safe padding); `theme_color` `#213769` |
| Emails | Horizontal lockup PNG (2x) | On a navy header band, 600 px email width, with alt text "Cavendish University Uganda" |
| Printed / PDF reports | Horizontal lockup | Top left, on a navy band |

Do not: recolour the crest, stretch it, put it on a photo, put the silver lockup on white, add effects (shadows, glows), or place "Visa Desk" inside the crest. Keep clear space around the lockup equal to the height of the "C" in the shield.

**Product name:** "Visa Desk" with the university lockup beside it; written out in full as "Cavendish Visa Desk". The email sender stays "Visa Updates" (PRD FR-40a).

## 7. Signature element: the pass card

The pass card is the student's home screen. It is the only place with decoration.

```
┌────────────────────────────────────────────┐  navy-deep base + silver guilloche
│ [crest]  Student Pass            Fee exempt│  (fine sine-wave lines at 8% opacity)
│                                            │
│  42                                        │  Montserrat 700, 56 px, white
│  days left                                 │  Roboto, silver-pale
│                                            │
│  Valid until  22 Jan 2027                  │
│  Amani Wanjiru · Kenya · CU-2023-0412      │
│ ────────────────────────────────────────── │
│ VD<KEN<WANJIRU<<AMANI<<<<<<<<<<<<<<<<<<<<< │  Roboto Mono 12 px, silver, letterspaced
│ CU20230412<<<270122<STUDENT<PASS<<<<<<<<<< │  (decorative; built from her own data)
└────────────────────────────────────────────┘
```

- The day count changes colour band with the status (urgent: an orange rule above the strip; expired: the number becomes "Expired", with a solid red overstay banner under the card showing days and the estimated penalty).
- The strip is decorative and `aria-hidden`; screen readers get the full sentence "Your student pass is valid until 22 January 2027, 42 days from today."
- It never shows a passport number. It uses only the student number, name and nationality code.

## 8. Expiry runway (staff overview)

In place of a row of identical KPI cards, the overview opens with one horizontal bar showing every international student by time to expiry:

```
Expired 14 │ 0–30 days 37 │ 31–60 days 52 │ 61–90 days 48 │ More than 90 days 611 │ No record 23
██████████ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒ ░░░░░░░░░░░░░░ ............................ ::::
```

- Each segment is a filter link: clicking "0–30 days" opens the student table already filtered.
- Segment widths are proportional, with a minimum width so small but critical groups (Expired) stay clickable.
- The three numbers that need action today sit beneath it in plain text: documents waiting for review, oldest waiting time, and reminders sent today against the daily email cap.

## 9. Components

| Component | Notes |
|---|---|
| **StatusBadge** | Pill, 12 px dot + text. Text is always the computed label ("12 days left"), never a bare colour. |
| **DaysLeft** | Tabular figure plus unit; negative values render as "Expired N days ago" in red. |
| **ChecklistItem** | 64 px row: document name, the requirement in one line ("Pages 1 and 2"), status chip, chevron. Rejected items show the reason inline and a "Retake photo" button. |
| **ImageCapture** | Full-screen sheet: camera or gallery, a document-shaped guide overlay, automatic compression with a progress line, then a preview with "Retake" and "Use this photo". Quality warnings are shown here before upload. |
| **CountryCombobox** | Searchable list of all 249 ISO countries, flag + name, matches on name, demonym and code ("ken", "Kenyan", "KE"). Recently used countries at the top for staff filters. Use small SVG flags (for example the `country-flag-icons` package, 3:2, 16 px high), **not flag emoji**: Windows does not draw flag emoji and shows "KE" instead (confirmed while testing the prototype), and most office PCs run Windows. |
| **DataTable** | Sticky header, 44 px rows, tabular figures, sortable headers with `aria-sort`, column chooser, saved views, row checkbox for bulk actions. Days-left column is right-aligned. |
| **ReviewViewer** | Image on the left (zoom, rotate, fit, keyboard: `+ − R`), checklist and decision on the right; `A` approve, `X` reject (opens reasons), `J/K` next/previous. Rejection reasons come from a list plus free text. |
| **Timeline** | Visa history, newest first: each pass period with dates, duration, fee and who verified it. |
| **EmptyState** | One sentence saying what this space is for, plus the action that fills it. |
| **Toast** | Confirms with the same verb as the button ("Approved", "Reminder sent"). Includes "Undo" for approve/reject for 8 seconds. |

## 10. Screens

### Student portal (mobile first)

1. **Sign in:** navy panel with the lockup; one field, "University email", and the button "Email me a sign-in code". Then a 6-digit code screen with automatic paste.
2. **First visit:** privacy notice (what is collected, why, who sees it, how long it is kept) with "I agree"; then the profile form (nationality combobox, student status new/continuing).
3. **Home:** the pass card; below it, one "Next step" card ("Upload 3 missing documents") and the checklist progress ("4 of 7 approved").
4. **Checklist:** the seven documents (eight images), with exam results shown only to continuing students.
5. **Capture:** see ImageCapture.
6. **Visa details:** enter expiry date and duration from the visa page; fee note (USD 100, or "Fee exempt" for EAC nationals); overstay warning text.
7. **Activity:** reminders received, review decisions, history of passes.

### Staff app

Sidebar: Overview, Students, Review queue (with count), Passes, Reminders, Reports, Settings, Audit log. Top bar: global search (`/` to focus), notifications, profile.

1. **Overview:** expiry runway, action-needed list (expired, 30 days or less with no application, rejected not re-uploaded), charts (expiries by month, nationalities, review time).
2. **Students:** DataTable with filters in a left panel on wide screens and a sheet on narrow ones.
3. **Student detail:** header with pass status and days left; tabs Documents, Pass history, Reminders, Notes, Activity; quick actions on the right.
4. **Review queue:** ReviewViewer, oldest first.
5. **Settings:** reminder schedule, fee-exempt countries, document types, email templates, staff and roles, email quota usage.

## 11. Copy guidelines

- Write to the student as "you". Plain English; many readers use English as a second or third language, so prefer short sentences and common words.
- Name things the way the student does: "student pass", "visa page", "passport data page", not internal names such as `visa_page` or "workflow status".
- Buttons say exactly what happens: "Email me a sign-in code", "Use this photo", "Send for review", "Approve", "Reject with reason", "Send reminder".
- Errors say what happened and how to fix it:
  - "This is a PDF. Take a photo of the page instead, or choose a JPG from your gallery."
  - "This photo is too small to read. Move closer so the page fills the frame."
  - "This photo looks blurry. Hold the phone still and retake it in good light."
- Reminders are factual and specific: "Your student pass expires on 22 Jan 2027, in 30 days. Upload your documents now so the office can apply before it expires. Staying after expiry costs USD 20 for every day."
- Never threaten, never blame. Overstay messages state the rule, the number of days and the next step.

## 12. Accessibility (target: WCAG 2.2 AA)

- All text and status pairs meet 4.5:1 (table in 3.3). Focus ring: 3 px `#9DB4E8` outline with a 2 px offset, visible on navy and on white.
- Every image upload has a text alternative (document type and status). The review viewer can be used with the keyboard only.
- Respect `prefers-reduced-motion`: the only motion is sheet transitions and the upload progress, both removed under reduced motion.
- Forms: visible labels (no placeholder-only fields), errors linked with `aria-describedby`, date inputs accept typing as well as a picker.
- Test with TalkBack on an Android Go phone and with 200% text zoom.

## 13. Implementation notes (Tailwind + shadcn/ui)

Map tokens to CSS variables in `app/globals.css` and reference them from `tailwind.config.ts`, so shadcn components pick up the brand automatically:

```css
:root {
  --background: 220 17% 97%;    /* paper   #F5F6F8 */
  --foreground: 230 35% 13%;    /* ink     #161B2E */
  --primary: 222 52% 27%;       /* navy    #213769 */
  --primary-foreground: 0 0% 100%;
  --muted-foreground: 223 10% 40%;
  --border: 222 17% 90%;
  --ring: 222 64% 76%;          /* #9DB4E8 */
  --radius: 0.5rem;
}
.dark {
  --background: 220 46% 10%;    /* #0E1626 */
  --card: 222 45% 16%;          /* #16213A */
  --foreground: 223 30% 93%;
  --primary: 222 64% 76%;
}
```

The complete token set, plus a working sample of each screen, is in `prototype/index.html`.
