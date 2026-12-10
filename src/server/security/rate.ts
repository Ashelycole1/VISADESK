type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/** [limit, window in seconds] (TECHNICAL-DESIGN section 12). */
export const LIMITS = {
  otpEmail: [5, 3600],
  otpIp: [20, 3600],
  upload: [30, 3600],
} as const satisfies Record<string, readonly [number, number]>;

/** Records one attempt under `key` if fewer than `limit` happened in the last `windowSeconds`. True means allowed. */
export async function hit(exec: Exec, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { rows } = await exec(
    `INSERT INTO rate_hits (key)
     SELECT $1 WHERE (SELECT count(*) FROM rate_hits WHERE key = $1 AND at > now() - make_interval(secs => $3)) < $2
     RETURNING 1`,
    [key, limit, windowSeconds],
  );
  if (Math.random() < 0.02) await exec("DELETE FROM rate_hits WHERE at < now() - interval '1 day'");
  return rows.length > 0;
}
