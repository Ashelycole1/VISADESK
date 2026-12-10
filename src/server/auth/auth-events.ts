import { renderEmail } from "@/server/mail/templates";
import type { Sender } from "@/server/mail/outbox";
import { hit } from "@/server/security/rate";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
type AuthEvent = {
  event_id?: string;
  event_type?: string;
  user?: { email?: string };
  event_data?: { otp_code?: string; expires_at?: string; delivery_preference?: string };
};

/**
 * Neon Auth's send.otp webhook: sends the sign-in code in the Visa Desk design, straight away
 * (not through the outbox, whose daily cap must never hold back a sign-in). Each event id is sent once.
 */
export async function handleAuthEvent(
  e: AuthEvent,
  deps: { exec: Exec; send: Sender; appUrl: string; now?: Date },
): Promise<"sent" | "duplicate" | "ignored"> {
  const code = e.event_data?.otp_code;
  const to = e.user?.email;
  if (e.event_type !== "send.otp" || e.event_data?.delivery_preference === "sms" || !code || !to || !e.event_id) return "ignored";
  const key = `auth-event:${e.event_id}`;
  if (!(await hit(deps.exec, key, 1, 86_400))) return "duplicate";
  const now = deps.now ?? new Date();
  const left = Date.parse(e.event_data?.expires_at ?? "") - now.getTime();
  const minutes = Number.isFinite(left) && left > 0 ? Math.max(1, Math.round(left / 60_000)) : 5;
  const m = renderEmail("sign_in_code", { code, minutes }, { appUrl: deps.appUrl });
  try {
    await deps.send({ to, ...m });
  } catch (err) {
    await deps.exec("DELETE FROM rate_hits WHERE key = $1", [key]);
    throw err;
  }
  return "sent";
}
