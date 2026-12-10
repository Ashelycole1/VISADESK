import { audit } from "@/server/audit/audit";
import type { AppUser } from "@/server/auth/resolve";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
type Result = { ok: true } | { ok: false; error: string };

/** Current office settings, keyed by name, plus the fee-exempt countries. */
export async function readSettings(exec: Exec): Promise<{ values: Record<string, unknown>; feeExempt: string[] }> {
  const [settings, exempt] = await Promise.all([
    exec("SELECT key, value FROM settings"),
    exec("SELECT name FROM countries WHERE fee_exempt ORDER BY name"),
  ]);
  return {
    values: Object.fromEntries(settings.rows.map((r) => [String(r.key), r.value])),
    feeExempt: exempt.rows.map((r) => String(r.name)),
  };
}

const DOMAIN = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The settings an admin can change here, with their label and how a typed value is read. */
export const EDITABLE = {
  allowed_domains: {
    label: "Who can sign in",
    parse(raw: string): { value: string[] } | { error: string } {
      const items = [...new Set(raw.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
      if (!items.length) return { error: "Enter at least one email domain, such as cavendish.ac.ug." };
      const bad = items.find((d) => !DOMAIN.test(d));
      return bad ? { error: `“${bad}” is not an email domain. Use the part after the @, such as cavendish.ac.ug.` } : { value: items };
    },
  },
  email_daily_cap: {
    label: "Daily sending limit",
    parse(raw: string): { value: number } | { error: string } {
      const n = Number(raw.replace(/[\s,]/g, ""));
      return Number.isInteger(n) && n >= 1 && n <= 10_000 ? { value: n } : { error: "Enter a whole number from 1 to 10,000." };
    },
  },
  reply_to: {
    label: "Replies go to",
    parse(raw: string): { value: string } | { error: string } {
      const v = raw.trim().toLowerCase();
      return EMAIL.test(v) ? { value: v } : { error: "Enter an email address, such as dos@cavendish.ac.ug." };
    },
  },
} as const;
export type EditableKey = keyof typeof EDITABLE;

const show = (v: unknown) => (Array.isArray(v) ? v.join(", ") : String(v ?? ""));
const ADMIN_ONLY = { ok: false as const, error: "Only an admin can change settings." };

export async function updateSetting(actor: AppUser, key: string, raw: string, exec: Exec): Promise<Result> {
  if (actor.role !== "admin") return ADMIN_ONLY;
  if (!(key in EDITABLE)) return { ok: false, error: "This setting cannot be changed here." };
  const def = EDITABLE[key as EditableKey];
  const parsed = def.parse(raw);
  if ("error" in parsed) return { ok: false, error: parsed.error };
  const before = (await exec("SELECT value FROM settings WHERE key = $1", [key])).rows[0]?.value;
  await exec(
    `INSERT INTO settings (key, value, updated_by, updated_at) VALUES ($1, $2::jsonb, $3, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [key, JSON.stringify(parsed.value), actor.id],
  );
  await audit({ actorId: actor.id, action: "settings.change", entity: "settings", meta: { key: def.label, from: show(before), to: show(parsed.value) } }, exec);
  return { ok: true };
}

export async function setFeeExempt(actor: AppUser, codes: string[], exec: Exec): Promise<Result> {
  if (actor.role !== "admin") return ADMIN_ONLY;
  const wanted = [...new Set(codes.map((c) => c.trim().toUpperCase()))];
  const known = (await exec("SELECT code FROM countries WHERE code = ANY($1::char(2)[])", [wanted])).rows.length;
  if (known !== wanted.length) return { ok: false, error: "Choose countries from the list." };
  const before = (await readSettings(exec)).feeExempt;
  await exec("UPDATE countries SET fee_exempt = (code = ANY($1::char(2)[]))", [wanted]);
  const after = (await readSettings(exec)).feeExempt;
  await audit({ actorId: actor.id, action: "settings.change", entity: "countries", meta: { key: "No fee for", from: before.join(", "), to: after.join(", ") } }, exec);
  return { ok: true };
}

/** The daily email limit and reply address, falling back to the environment. */
export async function mailSettings(exec: Exec): Promise<{ cap: number; replyTo: string | undefined }> {
  const { values } = await readSettings(exec);
  const cap = Number(values.email_daily_cap ?? process.env.EMAIL_DAILY_CAP ?? 100);
  return { cap: Number.isFinite(cap) && cap > 0 ? cap : 100, replyTo: (values.reply_to as string | undefined) ?? process.env.MAIL_REPLY_TO };
}
