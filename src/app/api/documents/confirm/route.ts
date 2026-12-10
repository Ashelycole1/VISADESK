import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { bucket } from "@/server/documents/storage";
import { confirmUpload } from "@/server/documents/uploads";

/** Checks the uploaded photo in the bucket and records it, or deletes it and says why. */
export async function POST(request: Request) {
  const user = await requireUser();
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await confirmUpload(
    user,
    { key: String(body.key ?? ""), docType: String(body.docType ?? ""), page: Number(body.page), sha256: String(body.sha256 ?? "") },
    { exec, storage: bucket },
  );
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
