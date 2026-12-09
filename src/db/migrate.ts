import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const DEFAULT_DIR = join(process.cwd(), "src", "db", "migrations");

type Exec = (sql: string) => Promise<unknown>;
type Query = (sql: string) => Promise<{ rows: { name: string }[] } | { name: string }[]>;

/**
 * Applies the *.sql files in name order that are not yet recorded in schema_migrations.
 * Returns the names it applied. Each file runs in its own transaction.
 */
export async function migrate(exec: Exec, dir: string = DEFAULT_DIR, query?: Query): Promise<string[]> {
  await exec("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set(await appliedNames(exec, query));
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const applied: string[] = [];
  for (const name of files) {
    if (done.has(name)) continue;
    const sql = await readFile(join(dir, name), "utf8");
    await exec(`BEGIN;\n${sql}\nINSERT INTO schema_migrations (name) VALUES ('${name.replace(/'/g, "''")}');\nCOMMIT;`);
    applied.push(name);
  }
  return applied;
}

async function appliedNames(exec: Exec, query?: Query): Promise<string[]> {
  const result = (await (query ?? exec)("SELECT name FROM schema_migrations")) as unknown;
  const rows = pickRows(result);
  return rows.map((r) => r.name);
}

/** Accepts the result shapes of PGlite (exec → [{rows}], query → {rows}) and the Neon driver (rows array). */
function pickRows(result: unknown): { name: string }[] {
  if (Array.isArray(result)) {
    const first = result[0] as { rows?: { name: string }[] } | undefined;
    if (first && Array.isArray(first.rows)) return first.rows;
    return result as { name: string }[];
  }
  return (result as { rows: { name: string }[] }).rows;
}
