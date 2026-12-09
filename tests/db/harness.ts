import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { migrate } from "@/db/migrate";

/** A fresh in-memory Postgres with every migration applied. */
export async function freshDb(): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { pg_trgm, citext } });
  await migrate((sql) => db.exec(sql));
  return db;
}
