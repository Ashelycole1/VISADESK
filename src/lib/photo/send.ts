import type { PreparedPhoto } from "./prepare";

type Result = { ok: true } | { ok: false; error: string };

const OFFLINE = "The photo did not send. Check your internet connection and try again.";

async function postJson(url: string, body: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return (await res.json().catch(() => ({ ok: false, error: OFFLINE }))) as Record<string, unknown>;
}

/** Sign, upload straight to the private bucket, then ask the server to check and record it. */
export async function sendPhoto(docType: string, page: number, photo: PreparedPhoto): Promise<Result> {
  try {
    const signed = await postJson("/api/uploads/sign", { docType, page, sizeBytes: photo.finalBytes, sha256: photo.sha256 });
    if (!signed.ok) return { ok: false, error: String(signed.error ?? OFFLINE) };

    const put = await fetch(String(signed.url), { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: photo.blob });
    if (!put.ok) return { ok: false, error: OFFLINE };

    const done = await postJson("/api/documents/confirm", { key: signed.key, docType, page, sha256: photo.sha256 });
    return done.ok ? { ok: true } : { ok: false, error: String(done.error ?? OFFLINE) };
  } catch {
    return { ok: false, error: OFFLINE };
  }
}
