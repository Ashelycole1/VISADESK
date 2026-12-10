/**
 * Branded "Visa Updates" emails (FR-38, FR-41a). Each email leads with the one fact that matters
 * (the document and its verdict, the new pass date, the code), then what to do, then where the
 * student's renewal stands. HTML for mail apps (tables, inline styles) plus a plain-text twin.
 */

export type TemplateData = {
  doc_rejected: { name: string; document: string; reason: string };
  doc_approved: { name: string; document: string };
  all_approved: { name: string };
  case_submitted: { name: string; date: string };
  renewed: { name: string; expiry: string };
  reminder: { name: string; status: string };
  sign_in_code: { code: string; minutes: number };
};
export type TemplateName = keyof TemplateData;
export type RenderedEmail = { subject: string; html: string; text: string };

const C = {
  navy: "#213769",
  navyDeep: "#121e38",
  navy50: "#f3f5fa",
  navy100: "#e4e9f4",
  ink: "#0f1830",
  ink2: "#38415a",
  muted: "#5d6679",
  line: "#e6e9f0",
  amberDot: "#dc6803",
};
const TONES = {
  action: { bar: "#b42318", bg: "#fef0ee", fg: "#b42318" },
  good: { bar: "#067647", bg: "#ecfdf3", fg: "#067647" },
  info: { bar: C.navy, bg: C.navy50, fg: C.navy },
  warn: { bar: C.amberDot, bg: "#fff6e6", fg: "#93370d" },
} as const;
const BODY = "Roboto,'Helvetica Neue',Arial,sans-serif";
const DISPLAY = "Montserrat,'Helvetica Neue',Arial,sans-serif";
const STAGES = ["Photos sent", "Checked by the office", "With Immigration", "Pass renewed"];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Body = {
  subject: string;
  preview: string;
  headline: string;
  name?: string;
  fact: { tone: keyof typeof TONES; label: string; value: string; note?: string; big?: boolean };
  paragraphs: string[];
  steps?: string[];
  /** Index of the current stage in STAGES; stages before it are done. 4 = all done. */
  stage?: number;
  action?: { label: string; path: string };
  why?: string;
};

function journeyHtml(stage: number): string {
  const cells = STAGES.map((s, i) => {
    const state = i < stage ? "done" : i === stage ? "now" : "next";
    const dot =
      state === "done"
        ? `background:${C.navy};border:2px solid ${C.navy};color:#ffffff`
        : state === "now"
          ? `background:#ffffff;border:2px solid ${C.amberDot};color:${C.amberDot}`
          : `background:#ffffff;border:2px solid ${C.line};color:${C.muted}`;
    const mark = state === "done" ? "&#10003;" : String(i + 1);
    return `<td width="25%" valign="top" style="padding:0 4px;text-align:center">
<div style="width:24px;height:24px;line-height:24px;border-radius:50%;margin:0 auto;font:600 12px ${BODY};${dot}">${mark}</div>
<div style="margin-top:6px;font:${state === "now" ? 600 : 400} 12px/16px ${BODY};color:${state === "next" ? C.muted : C.ink}">${s}</div></td>`;
  }).join("");
  return `<tr><td style="padding:8px 28px 4px"><p style="margin:0 0 10px;font:600 13px ${BODY};color:${C.muted}">Where your renewal is</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cells}</tr></table></td></tr>`;
}

function journeyText(stage: number): string {
  return `Where your renewal is: ${STAGES.map((s, i) => `${s}, ${i < stage ? "done" : i === stage ? "now" : "next"}`).join(". ")}.`;
}

function layout(b: Body, appUrl: string): RenderedEmail {
  const t = TONES[b.fact.tone];
  const link = b.action ? `${appUrl}${b.action.path}` : null;
  const why = b.why ?? "You get this email because you use Visa Desk, the university's student pass service.";
  const text = [
    ...(b.name ? [`Hello ${b.name},`, ""] : []),
    `${b.fact.label}: ${b.fact.value}`,
    ...(b.fact.note ? [b.fact.note] : []),
    "",
    ...b.paragraphs.flatMap((p) => [p, ""]),
    ...(b.steps ? [...b.steps.map((s, i) => `${i + 1}. ${s}`), ""] : []),
    ...(link ? [`${b.action!.label}: ${link}`, ""] : []),
    ...(b.stage !== undefined ? [journeyText(b.stage), ""] : []),
    "Visa Updates, Dean of Students office, Cavendish University Uganda",
    "Reply to this email to reach the office.",
    why,
  ].join("\n");

  const p = (s: string) => `<p style="margin:0 0 16px;font:400 16px/24px ${BODY};color:${C.ink2}">${esc(s)}</p>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${esc(b.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.navy50}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(b.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.navy50}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid ${C.line}">
<tr><td style="background:${C.navy};padding:18px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td valign="middle" width="90"><img src="${appUrl}/brand/cuu-crest-email.png" width="77" height="48" alt="Cavendish University Uganda" style="display:block;border:0"></td>
<td valign="middle" style="border-left:1px solid rgba(255,255,255,.35);padding-left:14px"><div style="font:700 18px/22px ${DISPLAY};color:#ffffff">Visa Desk</div><div style="font:400 12px/16px ${BODY};color:${C.navy100}">Dean of Students office</div></td>
</tr></table></td></tr>
<tr><td style="padding:28px 28px 4px">
<h1 style="margin:0 0 16px;font:700 22px/30px ${DISPLAY};color:${C.ink}">${esc(b.headline)}</h1>
${b.name ? p(`Hello ${b.name},`) : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:${t.bg};border-left:4px solid ${t.bar};border-radius:8px"><tr><td style="padding:14px 16px">
<div style="font:400 13px/18px ${BODY};color:${C.muted}">${esc(b.fact.label)}</div>
<div style="margin-top:2px;font:700 ${b.fact.big ? "34px/42px" : "18px/26px"} ${b.fact.big ? "'Courier New',monospace" : DISPLAY};letter-spacing:${b.fact.big ? "6px" : "0"};color:${t.fg}">${esc(b.fact.value)}</div>
${b.fact.note ? `<div style="margin-top:4px;font:400 15px/22px ${BODY};color:${C.ink}">${esc(b.fact.note)}</div>` : ""}
</td></tr></table>
${b.paragraphs.map(p).join("\n")}
${b.steps ? `<ol style="margin:0 0 16px;padding-left:22px;font:400 16px/24px ${BODY};color:${C.ink2}">${b.steps.map((s) => `<li style="margin-bottom:6px">${esc(s)}</li>`).join("")}</ol>` : ""}
${link ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="background:${C.navy};border-radius:10px"><a href="${link}" style="display:inline-block;padding:13px 22px;font:600 16px ${BODY};color:#ffffff;text-decoration:none">${esc(b.action!.label)}</a></td></tr></table>` : ""}
</td></tr>
${b.stage !== undefined ? journeyHtml(b.stage) : ""}
<tr><td style="padding:20px 28px 26px"><div style="border-top:1px solid ${C.line};padding-top:16px;font:400 13px/20px ${BODY};color:${C.muted}">
<strong style="color:${C.ink2}">Visa Updates</strong>, Dean of Students office, Cavendish University Uganda. Reply to this email to reach the office.<br>${esc(why)}
</div></td></tr>
</table></td></tr></table></body></html>`;
  return { subject: b.subject, html, text };
}

const OPEN_STEPS = ["Open Visa Desk on your phone.", "Go to Documents and take a photo of each item on the list.", "Wait for the office to check them. You get an email for each one."];

export function renderEmail<T extends TemplateName>(template: T, data: TemplateData[T], { appUrl }: { appUrl: string }): RenderedEmail {
  return layout(bodyFor(template, data), appUrl);
}

export type MessageSummary = { title: string; label: string; value: string; detail: string; tone: keyof typeof TONES; href: string | null };

/** The same message as a short card for the student's in-app Messages list. */
export function summarizeEmail<T extends TemplateName>(template: T, data: TemplateData[T]): MessageSummary {
  const b = bodyFor(template, data);
  return { title: b.headline, label: b.fact.label, value: b.fact.value, detail: b.fact.note ?? b.paragraphs[0] ?? "", tone: b.fact.tone, href: b.action?.path ?? null };
}

function bodyFor<T extends TemplateName>(template: T, data: TemplateData[T]): Body {
  const d = data as Partial<{ name: string; document: string; reason: string; date: string; expiry: string; status: string; code: string; minutes: number }>;
  switch (template) {
    case "doc_rejected":
      return {
          subject: `Retake your ${d.document} photo`,
          preview: `The office needs a new photo of your ${d.document}. ${d.reason}`,
          headline: `Retake your ${d.document} photo`,
          name: d.name,
          fact: { tone: "action", label: d.document!, value: "Sent back", note: d.reason },
          paragraphs: ["Take the photo again in Visa Desk. The office checks it as soon as it arrives."],
          action: { label: "Retake the photo", path: "/student/documents" },
          stage: 1,
        };
    case "doc_approved":
      return {
          subject: `Your ${d.document} photo is approved`,
          preview: `Your ${d.document} photo is approved. You do not need to send it again.`,
          headline: "One more document approved",
          name: d.name,
          fact: { tone: "good", label: d.document!, value: "Approved" },
          paragraphs: ["You do not need to send this one again. Keep sending the rest of the list."],
          action: { label: "See your documents", path: "/student/documents" },
          stage: 1,
        };
    case "all_approved":
      return {
          subject: "All your documents are approved",
          preview: "Every photo on your list is approved. The office now prepares your application.",
          headline: "Your documents are complete",
          name: d.name,
          fact: { tone: "good", label: "Your document list", value: "Every photo approved" },
          paragraphs: ["The office will now prepare your application to Immigration and will tell you if you need to visit."],
          action: { label: "Open Visa Desk", path: "/student" },
          stage: 2,
        };
    case "case_submitted":
      return {
          subject: "Your renewal is with Immigration",
          preview: `The office handed your application to Immigration on ${d.date}.`,
          headline: "Your renewal is with Immigration",
          name: d.name,
          fact: { tone: "info", label: "Handed to Immigration", value: d.date! },
          paragraphs: [`The office handed your application to Immigration on ${d.date}. We will tell you as soon as your new pass is ready.`, "Keep your passport with you in case Immigration asks to see it."],
          action: { label: "Open Visa Desk", path: "/student" },
          stage: 2,
        };
    case "renewed":
      return {
          subject: `Your student pass is renewed until ${d.expiry}`,
          preview: `Immigration renewed your student pass. It now ends on ${d.expiry}.`,
          headline: "Your student pass is renewed",
          name: d.name,
          fact: { tone: "good", label: "New end date", value: d.expiry! },
          paragraphs: ["Immigration renewed your student pass. We will remind you 90 days before it ends."],
          action: { label: "See your pass", path: "/student" },
          stage: 4,
        };
    case "reminder":
      return {
          subject: "Your student pass ends soon: send your documents",
          preview: d.status!,
          headline: "Time to renew your student pass",
          name: d.name,
          fact: { tone: "warn", label: "Your student pass", value: "Renewal needed", note: d.status },
          paragraphs: ["Send the photos of your documents now, so the office can apply before your pass ends. Staying after your pass ends costs USD 20 for every day."],
          steps: OPEN_STEPS,
          action: { label: "Send your documents", path: "/student/documents" },
          stage: 0,
        };
    case "sign_in_code":
      return {
          subject: `${d.code} is your Visa Desk sign-in code`,
          preview: `Your sign-in code is ${d.code}. It works for ${d.minutes} minutes.`,
          headline: "Your sign-in code",
          fact: { tone: "info", label: "Your sign-in code", value: d.code!, big: true },
          paragraphs: [
            `Type this code on the Visa Desk sign-in screen. It works for ${d.minutes} minutes and only once.`,
            "If you did not ask for this code, ignore this email. Nobody can sign in without it. The office will never ask you for this code.",
          ],
          why: "You get this email because someone asked to sign in to Visa Desk with this address.",
        };
  }
  throw new Error(`Unknown template ${template}`);
}
