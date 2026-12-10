/**
 * Creates (or updates) a staff account before that person's first sign-in.
 *   npm run staff:create -- --email dean@cavendish.ac.ug --name "Dean of Students" --role admin
 * Add --any-domain for staff whose email is outside the allowed university domains.
 * The person then signs in with Google or an email code and lands in the staff app.
 */
import { parseArgs } from "node:util";
import { Pool } from "@neondatabase/serverless";
import { isAllowedEmail } from "../src/server/auth/domains";

const STAFF_ROLES = ["officer", "admin", "auditor"] as const;

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
      role: { type: "string" },
      "any-domain": { type: "boolean", default: false },
    },
  });
  const email = values.email?.trim().toLowerCase();
  const name = values.name?.trim();
  const role = values.role as (typeof STAFF_ROLES)[number] | undefined;
  if (!email || !name || !role) throw new Error('Usage: --email <address> --name "<full name>" --role officer|admin|auditor');
  if (!STAFF_ROLES.includes(role)) throw new Error(`Role must be one of: ${STAFF_ROLES.join(", ")}`);

  const url = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("Set APP_DATABASE_URL in .env.local");
  const pool = new Pool({ connectionString: url });
  try {
    const { rows } = await pool.query("SELECT value FROM settings WHERE key = 'allowed_domains'");
    const domains = (rows[0]?.value as string[] | undefined) ?? ["cavendish.ac.ug"];
    if (!values["any-domain"] && !isAllowedEmail(email, domains)) throw new Error(`${email} is not on an allowed domain (${domains.join(", ")})`);
    const result = await pool.query(
      `INSERT INTO users (auth_user_id, email, role, name) VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role, name = EXCLUDED.name, is_active = true
       RETURNING (xmax = 0) AS created`,
      [`pending:${email}`, email, role, name],
    );
    console.log(`${result.rows[0].created ? "Created" : "Updated"} ${role} ${email}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
