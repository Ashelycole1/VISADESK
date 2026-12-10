import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { exec } from "@/server/db-exec";
import { mailSettings } from "@/server/admin/settings";
import { drainOutbox, type Sender } from "./outbox";

let transport: Transporter | undefined;

/** One SMTP transport from the environment (Resend during the pilot; any SMTP later, TECHNICAL-DESIGN section 9). */
export const smtpSender: Sender = (m) => sendWith(m, process.env.MAIL_REPLY_TO);

async function sendWith(m: Parameters<Sender>[0], replyTo: string | undefined) {
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const info = await transport.sendMail({
    from: { name: process.env.MAIL_FROM_NAME ?? "Visa Updates", address: process.env.MAIL_FROM_ADDRESS ?? "" },
    replyTo,
    to: m.to,
    subject: m.subject,
    html: m.html,
    text: m.text,
  });
  return { id: info.messageId };
};

export const appUrl = () => process.env.APP_URL ?? "https://visadesk.ashelycole.dev";

/** Sends what is due now. Safe to call often: the cap and statuses make it idempotent. */
export function sendDueEmails() {
  if (!process.env.SMTP_HOST) return Promise.resolve({ sent: 0, failed: 0, waiting: 0 });
  return mailSettings(exec).then(({ cap, replyTo }) => drainOutbox(exec, (m) => sendWith(m, replyTo), { cap, now: new Date(), appUrl: appUrl() }));
}
