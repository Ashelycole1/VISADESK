import { generateKeyPairSync, sign } from "node:crypto";
import { expect, test } from "vitest";
import { verifyNeonWebhook } from "@/server/auth/webhook";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1" } as JsonWebKey & { kid: string };
const b64u = (s: string | Buffer) => Buffer.from(s).toString("base64url");

function signed(body: string, ts: number) {
  const header = b64u(JSON.stringify({ alg: "EdDSA", kid: "k1" }));
  const payload = b64u(`${ts}.${b64u(body)}`);
  const sig = sign(null, Buffer.from(`${header}.${payload}`), privateKey).toString("base64url");
  return { signature: `${header}..${sig}`, kid: "k1", timestamp: String(ts) };
}
const keys = async (kid: string) => (kid === "k1" ? jwk : null);
const now = 1_765_000_000_000;

test("a body signed by Neon Auth is accepted", async () => {
  const body = '{"event_type":"send.otp"}';
  expect(await verifyNeonWebhook({ body, ...signed(body, now) }, keys, now)).toBe(true);
});

test("a changed body, an unknown key or an old timestamp is refused", async () => {
  const body = '{"event_type":"send.otp"}';
  expect(await verifyNeonWebhook({ ...signed(body, now), body: '{"event_type":"x"}' }, keys, now)).toBe(false);
  expect(await verifyNeonWebhook({ body, ...signed(body, now), kid: "nope" }, keys, now)).toBe(false);
  expect(await verifyNeonWebhook({ body, ...signed(body, now - 6 * 60_000) }, keys, now)).toBe(false);
  expect(await verifyNeonWebhook({ body, signature: "junk", kid: "k1", timestamp: String(now) }, keys, now)).toBe(false);
});
