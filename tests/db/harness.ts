import { PGlite, type PGliteInterface } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { migrate } from "@/db/migrate";

let template: Promise<PGlite> | undefined;

async function migratedTemplate(): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { pg_trgm, citext } });
  await migrate((sql) => db.exec(sql));
  return db;
}

/** A fresh in-memory Postgres with every migration applied: a clone of one migrated template per test file. */
export async function freshDb(): Promise<PGliteInterface> {
  template ??= migratedTemplate();
  return (await template).clone();
}
