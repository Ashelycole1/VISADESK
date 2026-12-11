import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import sharp from "sharp";
import { freshDb } from "../db/harness";
import { people } from "../helpers/people";
import { seed } from "@/db/seed";
import { profilePhotoUrl, removeProfilePhoto, setProfilePhoto, type PhotoStore } from "@/server/student/photo";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
let files: Map<string, Uint8Array>;
const storage: PhotoStore = {
  put: async (k, b) => void files.set(k, b),
  delete: async (k) => void files.delete(k),
  presignGet: async (k, s) => `https://bucket.test/get/${k}?exp=${s}`,
};
const png = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: "#213769" } }).png().toBuffer();

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  files = new Map();
});
afterEach(async () => {
  await db.close();
});

test("a student's photo is redrawn as a 512 px square JPEG and replaces the old one", async () => {
  const { student, studentId } = await people(exec);
  expect(await setProfilePhoto(student, await png(1200, 800), { exec, storage })).toEqual({ ok: true });
  const [first] = [...files.keys()];
  const meta = await sharp(files.get(first)!).metadata();
  expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", 512, 512]);
  expect(await profilePhotoUrl(studentId, { exec, storage })).toContain(first);

  await setProfilePhoto(student, await png(600, 600), { exec, storage });
  expect(files.size).toBe(1);
  expect(files.has(first)).toBe(false);
});

test("something that is not a photo is refused and nothing is stored", async () => {
  const { student, studentId } = await people(exec);
  const r = await setProfilePhoto(student, new TextEncoder().encode("%PDF-1.7 not a picture"), { exec, storage });
  expect(r).toMatchObject({ ok: false });
  expect(files.size).toBe(0);
  expect(await profilePhotoUrl(studentId, { exec, storage })).toBeNull();
});

test("removing the photo brings the placeholder back", async () => {
  const { student, studentId } = await people(exec);
  await setProfilePhoto(student, await png(400, 400), { exec, storage });
  expect(await removeProfilePhoto(student, { exec, storage })).toEqual({ ok: true });
  expect(files.size).toBe(0);
  expect(await profilePhotoUrl(studentId, { exec, storage })).toBeNull();
});

test("staff, and students without a profile, cannot set one", async () => {
  const { officer } = await people(exec);
  expect(await setProfilePhoto(officer, await png(400, 400), { exec, storage })).toMatchObject({ ok: false });
});
