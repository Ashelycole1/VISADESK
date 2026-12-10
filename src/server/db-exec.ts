import "server-only";
import { getSql } from "@/db/client";

/** Plain SQL with parameters, as the app's database role. Server code passes this to the testable modules. */
export const exec = async (text: string, params?: unknown[]) => ({
  rows: (await getSql().query(text, params)) as Record<string, unknown>[],
});
