import { summarizeEmail, type MessageSummary, type TemplateName } from "@/server/mail/templates";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
export type StudentMessage = MessageSummary & { id: string; at: string; delivered: boolean };

const KNOWN = new Set<TemplateName>(["doc_rejected", "doc_approved", "all_approved", "case_submitted", "renewed", "reminder"]);

/** The office's emails to one student, newest first, for the in-app Messages list. Emails still inside an undo window are left out. */
export async function studentMessages(email: string, exec: Exec): Promise<StudentMessage[]> {
  const { rows } = await exec(
    `SELECT id, template, data, status, COALESCE(sent_at, not_before) AS at FROM email_outbox
      WHERE to_email = $1 AND not_before <= now() AND status IN ('queued', 'sent')
      ORDER BY COALESCE(sent_at, not_before) DESC LIMIT 100`,
    [email],
  );
  return rows
    .filter((r) => KNOWN.has(r.template as TemplateName))
    .map((r) => ({
      id: String(r.id),
      at: new Date(r.at as string).toISOString(),
      delivered: r.status === "sent",
      ...summarizeEmail(r.template as TemplateName, r.data as never),
    }));
}
