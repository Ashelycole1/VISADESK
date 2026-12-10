import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let sqlClient: NeonQueryFunction<false, false> | undefined;
let dbClient: NeonHttpDatabase<typeof schema> | undefined;

/**
 * Tagged-template SQL over HTTP, as the app's database role (app_user). Connected on first use,
 * not at import, so `next build` never needs database secrets.
 *
 * APP_DATABASE_URL is the limited app_user role. DATABASE_URL (set by the Neon integration) is the
 * owner and is only a fallback for local work before `npm run db:app-role` has been run.
 */
export function getSql(): NeonQueryFunction<false, false> {
  if (!sqlClient) {
    const url = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
    if (!url) throw new Error("APP_DATABASE_URL is not set. Run `npm run db:app-role` or fill in .env.local.");
    sqlClient = neon(url);
  }
  return sqlClient;
}

/** Typed queries. Migrations are plain SQL in src/db/migrations, never generated from this. */
export function getDb(): NeonHttpDatabase<typeof schema> {
  dbClient ??= drizzle({ client: getSql(), schema });
  return dbClient;
}
