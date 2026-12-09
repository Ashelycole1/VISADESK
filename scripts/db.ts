/**
 * npm run db:migrate  → applies new SQL migrations (as the owner role)
 * npm run db:seed     → seeds countries, document types and settings (safe to rerun)
 * Reads DATABASE_URL_OWNER, falling back to DATABASE_URL. Load .env.local first: `node --env-file=.env.local`.
 */
import { Pool } from "@neondatabase/serverless";
import { migrate } from "../src/db/migrate";
import { seed } from "../src/db/seed";

async function main() {
  const command = process.argv[2];
  const url = process.env.DATABASE_URL_OWNER ?? process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL_OWNER (or DATABASE_URL) in .env.local");
  const pool = new Pool({ connectionString: url });
  try {
    if (command === "migrate") {
      const applied = await migrate((sql) => pool.query(sql), undefined, (sql) => pool.query(sql));
      console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Already up to date");
    } else if (command === "seed") {
      await seed((sql, params) => pool.query(sql, params));
      console.log("Seed complete");
    } else {
      throw new Error('Usage: tsx scripts/db.ts <migrate|seed>');
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
