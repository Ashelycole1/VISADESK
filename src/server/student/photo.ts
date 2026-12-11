import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { audit } from "@/server/audit/audit";
import type { AppUser } from "@/server/auth/resolve";
import type { Storage } from "@/server/documents/uploads";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
export type PhotoStore = Pick<Storage, "presignGet" | "delete"> & { put(key: string, body: Uint8Array, contentType: string): Promise<void> };
type Deps = { exec: Exec; storage: PhotoStore };
type Result = { ok: true } | { ok: false; error: string };

/** What the phone sends is already shrunk; this is a guard, not the normal size. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const SIDE = 512;
const GET_SECONDS = 300;

const MSG = {
  noProfile: "Fill in your profile first, then add a photo.",
  tooLarge: "This photo is too large. Choose another one.",
  notPhoto: "This file is not a photo. Choose a JPG or PNG.",
};

async function ownStudent(user: AppUser, exec: Exec) {
  if (user.role !== "student") return null;
  const r = (await exec("SELECT id, photo_key FROM students WHERE user_id = $1", [user.id])).rows[0];
  return r ? { id: String(r.id), photoKey: r.photo_key == null ? null : String(r.photo_key) } : null;
}

/**
 * Sets the signed-in student's profile picture. The server re-draws every photo as a 512 px square
 * JPEG, which also drops anything hidden in the file (location, camera details).
 */
export async function setProfilePhoto(user: AppUser, bytes: Uint8Array, { exec, storage }: Deps): Promise<Result> {
  const student = await ownStudent(user, exec);
  if (!student) return { ok: false, error: MSG.noProfile };
  if (bytes.byteLength > MAX_PHOTO_BYTES) return { ok: false, error: MSG.tooLarge };

  let jpeg: Uint8Array;
  try {
    jpeg = await sharp(bytes, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(SIDE, SIDE, { fit: "cover", position: "attention" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  } catch {
    return { ok: false, error: MSG.notPhoto };
  }

  const key = `students/${student.id}/profile/${randomUUID()}.jpg`;
  await storage.put(key, jpeg, "image/jpeg");
  await exec("UPDATE students SET photo_key = $1 WHERE id = $2", [key, student.id]);
  await audit({ actorId: user.id, action: "student.photo", entity: "students", entityId: student.id, meta: { set: true } }, exec);
  if (student.photoKey) await storage.delete(student.photoKey).catch(() => undefined);
  return { ok: true };
}

/** Takes the profile picture away; the placeholder shows again. */
export async function removeProfilePhoto(user: AppUser, { exec, storage }: Deps): Promise<Result> {
  const student = await ownStudent(user, exec);
  if (!student) return { ok: false, error: MSG.noProfile };
  if (!student.photoKey) return { ok: true };
  await exec("UPDATE students SET photo_key = NULL WHERE id = $1", [student.id]);
  await audit({ actorId: user.id, action: "student.photo", entity: "students", entityId: student.id, meta: { set: false } }, exec);
  await storage.delete(student.photoKey).catch(() => undefined);
  return { ok: true };
}

/** A 5-minute link to a student's profile picture, or null when there is none. Callers check who may see it. */
export async function profilePhotoUrl(studentId: string, { exec, storage }: { exec: Exec; storage: Pick<Storage, "presignGet"> }): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/.test(studentId)) return null;
  const key = (await exec("SELECT photo_key FROM students WHERE id = $1", [studentId])).rows[0]?.photo_key;
  return key ? storage.presignGet(String(key), GET_SECONDS) : null;
}
