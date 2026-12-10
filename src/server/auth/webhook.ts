import { createPublicKey, verify } from "node:crypto";

export type SignedRequest = { body: string; signature: string; kid: string; timestamp: string };
type KeyLookup = (kid: string) => Promise<JsonWebKey | null>;

const MAX_AGE_MS = 5 * 60_000;
const b64u = (s: string) => Buffer.from(s).toString("base64url");

/**
 * Checks a Neon Auth webhook: a detached Ed25519 JWS over
 * base64url(timestamp + "." + base64url(rawBody)), signed by a key from the project's JWKS.
 */
export async function verifyNeonWebhook(r: SignedRequest, keyFor: KeyLookup, now = Date.now()): Promise<boolean> {
  const ts = Number(r.timestamp);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > MAX_AGE_MS) return false;
  const [header, empty, sig] = r.signature.split(".");
  if (!header || empty !== "" || !sig) return false;
  const jwk = await keyFor(r.kid).catch(() => null);
  if (!jwk) return false;
  try {
    const input = `${header}.${b64u(`${r.timestamp}.${b64u(r.body)}`)}`;
    return verify(null, Buffer.from(input), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(sig, "base64url"));
  } catch {
    return false;
  }
}

let cache: { at: number; keys: (JsonWebKey & { kid?: string })[] } | undefined;

/** Neon Auth's public keys, cached for 10 minutes and refetched once when a kid is unknown. */
export async function neonAuthKey(kid: string): Promise<JsonWebKey | null> {
  const base = process.env.NEON_AUTH_BASE_URL;
  if (!base) return null;
  const load = async () => {
    const res = await fetch(`${base.replace(/\/$/, "")}/.well-known/jwks.json`, { cache: "no-store" });
    cache = { at: Date.now(), keys: ((await res.json()) as { keys: (JsonWebKey & { kid?: string })[] }).keys ?? [] };
  };
  if (!cache || Date.now() - cache.at > 600_000) await load();
  let key = cache!.keys.find((k) => k.kid === kid);
  if (!key) {
    await load();
    key = cache!.keys.find((k) => k.kid === kid);
  }
  return key ?? null;
}
