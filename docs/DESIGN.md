---
name: Cavendish Visa Desk
description: Student-pass compliance for Cavendish University Uganda. Stripe/Notion polish, mobile-money directness, unmistakably Cavendish.
colors:
  navy: "#213769"
  navy-hover: "#1A2C55"
  navy-deep: "#121E38"
  navy-50: "#F3F5FA"
  navy-100: "#E4E9F4"
  silver: "#BCBEC0"
  silver-pale: "#D1D3D4"
  surface: "#FFFFFF"
  ink: "#0F1830"
  ink-2: "#38415A"
  muted: "#5D6679"
  line: "#E6E9F0"
  line-2: "#D3D8E3"
  focus: "#3E63C7"
  red: "#B42318"
  red-bg: "#FEF0EE"
  amber: "#93370D"
  amber-dot: "#DC6803"
  amber-bg: "#FFF6E6"
  green: "#067647"
  green-bg: "#ECFDF3"
  blue: "#175CD3"
  blue-bg: "#EFF6FF"
  grey: "#475467"
  grey-bg: "#F2F4F7"
typography:
  headline:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: "56px"
    fontWeight: 700
    lineHeight: "60px"
    letterSpacing: "-0.02em"
  display:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: "36px"
    letterSpacing: "-0.01em"
  h1:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: "32px"
    letterSpacing: "-0.01em"
  h2:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: "22px"
  metric:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: "42px"
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  body-lead:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
  label:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "28px"
  page-x: "40px"
components:
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "38px"
  button-primary-hover:
    backgroundColor: "{colors.navy-hover}"
  button-primary-lg:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "38px"
  button-secondary-hover:
    backgroundColor: "{colors.navy-50}"
  button-student:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    height: "56px"
    width: "100%"
  tag-urgent:
    backgroundColor: "{colors.red-bg}"
    textColor: "{colors.red}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    height: "22px"
  tag-watch:
    backgroundColor: "{colors.amber-bg}"
    textColor: "{colors.amber}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    height: "22px"
  tag-valid:
    backgroundColor: "{colors.green-bg}"
    textColor: "{colors.green}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    height: "22px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "38px"
  sidebar:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.silver-pale}"
    width: "256px"
  sidebar-collapsed:
    backgroundColor: "{colors.navy}"
    width: "72px"
  nav-item-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.navy}"
    rounded: "{rounded.md}"
    height: "40px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "20px"
---

# Design System: Cavendish Visa Desk

## Overview

Visa Desk is an operating tool, not a showcase. The Dean of Students, the international-students officer and about 800 students use it to keep every student pass valid. Its users are not technical, so every screen opens on **one plain sentence and one large action**, the way MTN MoMo and Airtel Money do, finished to the standard of Stripe and Notion.

Identity comes from Cavendish, not from metaphor: white working surfaces, a committed navy shell with the silver crest, Montserrat headings and Roboto text. Themed decoration (boarding passes, stamps, maps, ceremonies) was tried and rejected as gimmicky; do not bring it back.

Key characteristics:
- White surfaces everywhere work happens; navy only for the shell, primary actions and the student header.
- Status colour (red, amber, green, blue) appears only to say something about a pass or a task, never as decoration.
- Plain sentence-case copy that says what happens: "Send 11 reminders", not "Submit".
- Tabular figures on every number (`font-feature-settings: "tnum"`).

Reference implementation: `prototype/index.html`. Technical architecture lives in `TECHNICAL-DESIGN.md`; requirements in `PRD.md`.

## Colors

- **Navy `#213769`** is Cavendish's brand colour (from the cavendish.ac.ug theme). It fills the sidebar, the student header, primary buttons and active navigation. Hover darkens to `#1A2C55`.
- **Navy deep `#121E38`** is for the prototype switcher and the phone bezel only.
- **Navy 50 / 100** (`#F3F5FA`, `#E4E9F4`) are the only tints: hover rows, quiet icon wells, text selection.
- **Silver `#BCBEC0` / `#D1D3D4`** belong to the crest and sit on navy only (sidebar text, hairlines at 22% alpha). Never put silver on white.
- **Surface `#FFFFFF`** is the default page. There is no grey canvas; the earlier grey look was rejected.
- **Ink `#0F1830`**, **ink-2 `#38415A`**, **muted `#5D6679`** give three text levels. All pass 4.5:1 on white.
- **Lines `#E6E9F0` / `#D3D8E3`** are 1px hairlines for panels, tables and inputs.
- **Status pairs** (text on tint, all ≥ 4.5:1):

| Meaning | Text | Tint | Used for |
|---|---|---|---|
| Overstaying, expired, reject | `#B42318` | `#FEF0EE` | overstays, the hot urgent tile, retake requests |
| Ends within 90 days | `#93370D` (dot `#DC6803`) | `#FFF6E6` | watch and urgent windows |
| Valid, approved | `#067647` | `#ECFDF3` | valid passes, approved documents, approve button |
| Being checked | `#175CD3` | `#EFF6FF` | documents in review |
| Not started, neutral | `#475467` | `#F2F4F7` | not uploaded, later steps |

- **Focus `#3E63C7`** is a 2px outline with a 2px offset on every interactive element.

## Typography

- **Montserrat 700** for headings, page titles, big numbers and the "Visa Desk" wordmark. It is Cavendish's heading face. Letter-spacing −0.01em at 26px and above.
- **Roboto 400/500/700** for everything else. Body text is 14/20 in the staff app and 15–16px on the student phone. Sentence case throughout; no all-caps labels and no eyebrow text above headings.
- Scale: headline 56/60 on desktop and 40/43 on phones (public pages only, such as the landing page; never inside the app), display 30/36 (greeting), h1 26/32 (page title), section 18/24, h2 16/22 (panel title), metric 34/42, body 14/20, lead 16/24, label 12/16.
- Dates: "10 Dec 2026" in prose, DD/MM/YYYY in tables. Money: "USD 3,120".

## Layout

- **Staff:** a two-column grid. The sidebar is 256px and collapses to a 72px icon rail (toggle button or the `[` key, remembered between visits). Content sits in a column capped at 1240px with 40px side padding.
- **Overview order:** greeting with its main action, then "Urgent right now" (four click-through sections), then "Needs you today" (full-width task rows, each with one large button), then the renewal pipeline, then the trend charts, then nationality and office performance.
- **Act from the list:** selecting a queue row opens a 480px side panel; the user never leaves the table to act.
- **Student:** a phone-first single column. A navy header holds the crest, the page title and the avatar button (profile and settings). There is a 4-tab bottom bar, and every primary action is a full-width 56px button.
- **Breakpoints:** 1180px (two-column grids collapse to one); 900px (sidebar becomes a rail that opens as an overlay); 640px (task buttons go full width, the greeting buttons stack).

## Elevation & Depth

The interface is flat: hierarchy comes from hairlines and spacing, not shadows. One soft shadow (`0 12px 32px -8px rgba(15,24,48,.18), 0 2px 6px rgba(15,24,48,.06)`) is reserved for floating layers: the side panel, the command palette, toasts and the prototype switcher. Scrims are navy-ink at 24–45%.

## Shapes

8px radius for controls, 12px for panels and tables, 14–16px on the student phone (cards, buttons), 6px for tags, full pills for filter chips and switches. Avatars are circles with initials. Icons are Lucide-style SVG strokes at 1.75px on a 24px grid, shown at 16, 18 or 22px; never emoji.

## Components

- **Buttons:** primary navy, secondary white with a hairline border, approve green, reject red-outline. Sizes are 38, 44 (large) and 56px (student). Disabled is 50% opacity. Labels name the result ("Send 11 reminders" → toast "11 reminders queued").
- **Urgent box:** one bordered box split into four sections, each with a coloured dot label, a big coloured number, one consequence line and a "See who" link. The overstay section carries the red tint. The whole section is the button.
- **Task row:** a 44px icon well in its status tint, a 15px title and a muted line, with a large primary button on the right. Done rows fade to 55% opacity, are struck through, and the button becomes "Done".
- **Table:** 40px header in 12px muted text, 56px rows, a checkbox column, initials avatars, right-aligned tabular numbers. Hover uses navy 50. Selecting rows shows a navy bulk-action bar.
- **Side panel:** identity header; a status block in its status tint with the one next action; a documents checklist; pass-history timeline; staff notes.
- **Tags:** dot plus label in a status pair, 22px high.
- **Command palette (Ctrl+K):** native `<dialog>`, 640px wide, results grouped into Students and Actions, arrow-key selection.
- **Student status card:** white card overlapping the navy header, with "Ends in 23 days" in a 28px status colour, the date, and a progress meter.
- **Switch:** 46×28 pill, green when on, `role="switch"`.
- **Report sheet:** navy letterhead band with the crest, prose summary, a four-figure strip, the trend chart, a table and a signature line. It prints cleanly.

## Do's and Don'ts

Do:
- Open every screen with one sentence that says where things stand and one obvious action.
- Make every number a door: urgent tiles, pipeline stages and calendar days all open the matching list.
- Show the consequence in money or days ("USD 280 a day"), not abstract scores.
- Label sample data as sample.
- Keep the crest on navy surfaces only.

Don't:
- Don't use themed metaphors (passes as tickets, stamps, maps, ceremonies).
- Don't use a grey page canvas, gradient text, glass effects or decorative shadows.
- Don't use colour without meaning, or show status by colour alone (always pair it with words).
- Don't use eyebrow or kicker labels, all-caps labels, or one-sided accent bars on cards.
- Don't open a modal when a side panel or inline action will do.
