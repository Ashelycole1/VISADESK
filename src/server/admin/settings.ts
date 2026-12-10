type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/** Current office settings, keyed by name, plus the fee-exempt countries. */
export async function readSettings(exec: Exec): Promise<{ values: Record<string, unknown>; feeExempt: string[] }> {
  const [settings, exempt] = await Promise.all([
    exec("SELECT key, value FROM settings"),
    exec("SELECT name FROM countries WHERE fee_exempt ORDER BY name"),
  ]);
  return {
    values: Object.fromEntries(settings.rows.map((r) => [String(r.key), r.value])),
    feeExempt: exempt.rows.map((r) => String(r.name)),
  };
}
