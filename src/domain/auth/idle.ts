/** Staff sessions expire after 8 hours of inactivity (PRD FR-2). */
export const IDLE_MS = 8 * 3600_000;

/** `lastSeen` is the vd_seen cookie: milliseconds since the epoch, as text. */
export function idleExpired(lastSeen: string | undefined, now: number): boolean {
  const t = Number(lastSeen);
  return lastSeen !== undefined && Number.isFinite(t) && t > 0 && now - t > IDLE_MS;
}
