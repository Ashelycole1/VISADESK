/**
 * Creates the limited database role the app connects as (app_user) and grants it what it needs.
 * Run as the owner: `npm run db:app-role`. Prints only the role name, never the password.
 * `--env-file=<path>` saves the connection string to another file (e.g. .env.production.local).
 * Safe to rerun: an existing role keeps its password and only gets its grants refreshed.
 *
 * Why SQL and not `neon roles create`: roles made by the Neon CLI/console join neon_superuser,
 * which would let the app bypass the audit-log protection. A role made with SQL does not.
 */
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { Pool } from "@neondatabase/serverless";

const ROLE = "app_user";

async function main() {
  const ownerUrl = process.env.DATABASE_URL_OWNER;
  if (!ownerUrl) throw new Error("Set DATABASE_URL_OWNER in .env.local");
  const pool = new Pool({ connectionString: ownerUrl });
  const password = randomBytes(24).toString("base64url");
  let created = false;
  try {
    const { rows } = await pool.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [ROLE]);
    created = rows.length === 0;
    if (created) {
      await pool.query(`CREATE ROLE ${ROLE} WITH LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`);
    }
    await pool.query(`
      GRANT USAGE ON SCHEMA public TO ${ROLE};
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${ROLE};
      REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM ${ROLE};
      GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${ROLE};
      GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO ${ROLE};
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${ROLE};
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${ROLE};`);
    const { rows: member } = await pool.query("SELECT pg_has_role($1, 'neon_superuser', 'member') AS m", [ROLE]);
    if (member[0]?.m) throw new Error(`${ROLE} is a member of neon_superuser; delete it in the Neon console and rerun`);
  } finally {
    await pool.end();
  }

  if (!created) {
    console.log(`${ROLE} already exists; grants refreshed, connection string unchanged`);
    return;
  }
  const url = new URL(ownerUrl);
  url.username = ROLE;
  url.password = password;
  const target = process.argv.find((a) => a.startsWith("--env-file="))?.slice("--env-file=".length);
  if (process.argv.includes("--write-env") || target) {
    const path = target ?? ".env.local";
    const lines = readFileSync(path, "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("APP_DATABASE_URL="));
    writeFileSync(path, [...lines, `APP_DATABASE_URL=${url.toString()}`].join("\n") + "\n");
    console.log(`${ROLE} ready; APP_DATABASE_URL saved in ${path}`);
  } else {
    console.log(`${ROLE} ready. Pass --write-env to save its connection string to .env.local.`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
