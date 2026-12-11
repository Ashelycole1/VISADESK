import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { bucket } from "@/server/documents/storage";
import { hit, LIMITS } from "@/server/security/rate";
import { MAX_PHOTO_BYTES, removeProfilePhoto, setProfilePhoto } from "@/server/student/photo";

/** The student's own profile photo: POST a file field "photo" to set it, DELETE to remove it. */
export async function POST(request: Request) {
  const user = await requireRole("student");
  if (!(await hit(exec, `upload:${user.id}`, ...LIMITS.upload))) {
    return NextResponse.json({ ok: false, error: "Too many uploads in the last hour. Try again later." }, { status: 429 });
  }
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_PHOTO_BYTES + 64 * 1024) return NextResponse.json({ ok: false, error: "This photo is too large. Choose another one." }, { status: 413 });
  const file = (await request.formData().catch(() => null))?.get("photo");
  if (!(file instanceof Blob)) return NextResponse.json({ ok: false, error: "Choose a photo first." }, { status: 400 });
  const result = await setProfilePhoto(user, new Uint8Array(await file.arrayBuffer()), { exec, storage: bucket });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}

export async function DELETE() {
  const user = await requireRole("student");
  const result = await removeProfilePhoto(user, { exec, storage: bucket });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
