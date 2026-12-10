import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { bucket } from "@/server/documents/storage";
import { signUpload } from "@/server/documents/uploads";

/** A 60-second signed link to upload one compressed photo. */
export async function POST(request: Request) {
  const user = await requireUser();
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await signUpload(
    user,
    { docType: String(body.docType ?? ""), page: Number(body.page), sizeBytes: Number(body.sizeBytes), sha256: String(body.sha256 ?? "") },
    { exec, storage: bucket },
  );
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
