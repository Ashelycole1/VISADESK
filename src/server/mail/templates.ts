/** Branded "Visa Updates" emails (FR-38, FR-41a): navy header with the crest, HTML plus plain text. */

export type TemplateData = {
  doc_rejected: { name: string; document: string; reason: string };
  doc_approved: { name: string; document: string };
  all_approved: { name: string };
  case_submitted: { name: string; date: string };
  renewed: { name: string; expiry: string };
  reminder: { name: string; status: string };
};
export type TemplateName = keyof TemplateData;
export type RenderedEmail = { subject: string; html: string; text: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Body = { subject: string; name: string; paragraphs: string[]; action: { label: string; path: string } };

function layout(b: Body, appUrl: string): RenderedEmail {
  const link = `${appUrl}${b.action.path}`;
  const text = [`Hello ${b.name},`, "", ...b.paragraphs.flatMap((p) => [p, ""]), `${b.action.label}: ${link}`, "", "Visa Updates", "Dean of Students office, Cavendish University Uganda", "Reply to this email to reach the office."].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f3f5fa;font-family:Roboto,Arial,sans-serif;color:#0f1830">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#213769;padding:20px 28px"><img src="${appUrl}/brand/cuu-crest-email.png" width="77" height="48" alt="Cavendish University Uganda" style="display:block;border:0"></td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 16px;font-size:16px;line-height:24px">Hello ${esc(b.name)},</p>
${b.paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:24px">${esc(p)}</p>`).join("\n")}
<p style="margin:24px 0"><a href="${link}" style="display:inline-block;background:#213769;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">${esc(b.action.label)}</a></p>
<p style="margin:0;font-size:14px;line-height:20px;color:#5d6679">Visa Updates, Dean of Students office, Cavendish University Uganda. Reply to this email to reach the office.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject: `[Visa Updates] ${b.subject}`, html, text };
}

export function renderEmail<T extends TemplateName>(template: T, data: TemplateData[T], { appUrl }: { appUrl: string }): RenderedEmail {
  const d = data as { name: string } & Partial<TemplateData["doc_rejected"] & TemplateData["case_submitted"] & TemplateData["renewed"] & TemplateData["reminder"]>;
  switch (template) {
    case "doc_rejected":
      return layout(
        {
          subject: `Please retake your ${d.document} photo`,
          name: d.name,
          paragraphs: [`The office looked at your ${d.document} photo and needs a new one. ${d.reason}`, "Take the photo again in Visa Desk. The office checks it as soon as it arrives."],
          action: { label: "Retake the photo", path: "/student/documents" },
        },
        appUrl,
      );
    case "doc_approved":
      return layout(
        {
          subject: `Your ${d.document} photo is approved`,
          name: d.name,
          paragraphs: [`The office approved your ${d.document} photo. You do not need to send it again.`],
          action: { label: "See your documents", path: "/student/documents" },
        },
        appUrl,
      );
    case "all_approved":
      return layout(
        {
          subject: "All your documents are approved",
          name: d.name,
          paragraphs: ["Every photo on your list is approved. The office will now prepare your application to immigration and will tell you if you need to visit."],
          action: { label: "Open Visa Desk", path: "/student" },
        },
        appUrl,
      );
    case "case_submitted":
      return layout(
        {
          subject: "Your renewal is with Immigration",
          name: d.name,
          paragraphs: [`The office handed your application to Immigration on ${d.date}. We will tell you as soon as your new pass is ready.`, "Keep your passport with you in case Immigration asks to see it."],
          action: { label: "Open Visa Desk", path: "/student" },
        },
        appUrl,
      );
    case "renewed":
      return layout(
        {
          subject: "Your student pass is renewed",
          name: d.name,
          paragraphs: [`Immigration renewed your student pass. Your new pass ends on ${d.expiry}.`, "We will remind you 90 days before it ends."],
          action: { label: "See your pass", path: "/student" },
        },
        appUrl,
      );
    case "reminder":
      return layout(
        {
          subject: "Please send your documents",
          name: d.name,
          paragraphs: [
            `${d.status} Send the photos of your documents now, so the office can apply before your pass ends.`,
            "Staying after your pass ends costs USD 20 for every day.",
          ],
          action: { label: "Send your documents", path: "/student/documents" },
        },
        appUrl,
      );
  }
  throw new Error(`Unknown template ${template}`);
}
