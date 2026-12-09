import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Run `neon env pull` or fill in .env.local.");

/** Tagged-template SQL over HTTP, as the app's database role (app_user). */
export const sql = neon(url);

/** Typed queries. Migrations are plain SQL in src/db/migrations, never generated from this. */
export const db = drizzle({ client: sql, schema });
