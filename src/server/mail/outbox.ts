import { renderEmail, type TemplateData, type TemplateName } from "./templates";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/** Sends one rendered email; returns the provider's message id. */
export type Sender = (m: { to: string; subject: string; html: string; text: string }) => Promise<{ id: string }>;

const MAX_ATTEMPTS = 5;
const DAY = 86_400_000;
const KAMPALA = 3 * 3_600_000; // UTC+3, no daylight saving

/** Queue an email. Priority 1 events, 2 reminders, 3 digests (FR-40b). A delay leaves room for undo. */
export async function enqueue<T extends TemplateName>(
  exec: Exec,
  e: { to: string; template: T; data: TemplateData[T] & { ref?: string }; priority: 1 | 2 | 3; delaySeconds?: number },
): Promise<string> {
  const { rows } = await exec(
    `INSERT INTO email_outbox (to_email, template, data, priority, not_before)
     VALUES ($1, $2, $3, $4, now() + make_interval(secs => $5)) RETURNING id`,
    [e.to, e.template, JSON.stringify(e.data), e.priority, e.delaySeconds ?? 0],
  );
  return String(rows[0].id);
}

/** Deletes emails that have not gone yet (undo). Returns how many were removed. */
export async function cancelQueued(exec: Exec, ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const { rows } = await exec(`DELETE FROM email_outbox WHERE id = ANY($1::uuid[]) AND status = 'queued' RETURNING id`, [ids]);
  return rows.length;
}

/** Sends what is due, by priority then age, within the daily cap for the Kampala day. */
export async function drainOutbox(
  exec: Exec,
  send: Sender,
  { cap, now, appUrl }: { cap: number; now: Date; appUrl: string },
): Promise<{ sent: number; failed: number; waiting: number }> {
  const dayStart = new Date(Math.floor((now.getTime() + KAMPALA) / DAY) * DAY - KAMPALA);
  const today = Number((await exec(`SELECT count(*)::int AS n FROM email_outbox WHERE status = 'sent' AND sent_at >= $1`, [dayStart])).rows[0].n);
  const room = Math.max(0, cap - today);

  const due = room
    ? (
        await exec(
          `SELECT id, to_email::text AS to_email, template, data, attempts FROM email_outbox
            WHERE status = 'queued' AND not_before <= $1 ORDER BY priority, not_before, created_at LIMIT $2`,
          [now, room],
        )
      ).rows
    : [];

  let sent = 0;
  let failed = 0;
  for (const r of due) {
    try {
      const m = renderEmail(r.template as TemplateName, r.data as never, { appUrl });
      const { id } = await send({ to: String(r.to_email), ...m });
      await exec(`UPDATE email_outbox SET status = 'sent', sent_at = $2, provider_id = $3, attempts = attempts + 1 WHERE id = $1`, [r.id, now, id]);
      sent++;
    } catch (e) {
      const attempts = Number(r.attempts) + 1;
      await exec(
        `UPDATE email_outbox SET attempts = $2, last_error = $3, status = CASE WHEN $2 >= ${MAX_ATTEMPTS} THEN 'failed' ELSE 'queued' END,
                not_before = $4 WHERE id = $1`,
        [r.id, attempts, String((e as Error).message ?? e).slice(0, 500), new Date(now.getTime() + attempts * 5 * 60_000)],
      );
      failed++;
    }
  }
  const waiting = Number((await exec(`SELECT count(*)::int AS n FROM email_outbox WHERE status = 'queued' AND not_before <= $1`, [now])).rows[0].n);
  return { sent, failed, waiting };
}
