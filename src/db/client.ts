import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// APP_DATABASE_URL is the limited app_user role. DATABASE_URL (set by the Neon integration) is the
// owner and is only a fallback for local work before `npm run db:app-role` has been run.
const url = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("APP_DATABASE_URL is not set. Run `npm run db:app-role` or fill in .env.local.");

/** Tagged-template SQL over HTTP, as the app's database role (app_user). */
export const sql = neon(url);

/** Typed queries. Migrations are plain SQL in src/db/migrations, never generated from this. */
export const db = drizzle({ client: sql, schema });
