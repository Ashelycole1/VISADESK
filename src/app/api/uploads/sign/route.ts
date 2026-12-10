import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { bucket } from "@/server/documents/storage";
import { signUpload } from "@/server/documents/uploads";
import { hit, LIMITS } from "@/server/security/rate";

/** A 60-second signed link to upload one compressed photo. */
export async function POST(request: Request) {
  const user = await requireUser();
  if (!(await hit(exec, `upload:${user.id}`, ...LIMITS.upload))) {
    return NextResponse.json({ ok: false, error: "Too many uploads in the last hour. Try again later." }, { status: 429 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await signUpload(
    user,
    { docType: String(body.docType ?? ""), page: Number(body.page), sizeBytes: Number(body.sizeBytes), sha256: String(body.sha256 ?? "") },
    { exec, storage: bucket },
  );
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
