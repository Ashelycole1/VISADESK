import { createHash } from "node:crypto";
import sharp from "sharp";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { seed } from "@/db/seed";
import type { AppUser } from "@/server/auth/resolve";
import { confirmUpload, documentUrl, listDocuments, signUpload, type Storage } from "@/server/documents/uploads";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);

/** In-memory bucket: a signed PUT is simulated by `put`. */
function memoryStorage() {
  const objects = new Map<string, Uint8Array>();
  const storage: Storage = {
    presignPut: async (key, o) => `https://bucket.test/put/${key}?len=${o.contentLength}`,
    presignGet: async (key, s) => `https://bucket.test/get/${key}?exp=${s}`,
    get: async (key) => objects.get(key) ?? null,
    delete: async (key) => void objects.delete(key),
  };
  return { storage, objects, put: (key: string, bytes: Uint8Array) => objects.set(key, bytes) };
}

let mem: ReturnType<typeof memoryStorage>;
let amani: AppUser;
let studentId: string;
const deps = () => ({ exec, storage: mem.storage });

afterEach(async () => {
  await db.close();
});

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  mem = memoryStorage();
  const u = await exec("insert into users (auth_user_id, email, role, name) values ('a', 'amani@students.cavendish.ac.ug', 'student', 'Amani') returning id");
  amani = { id: String(u.rows[0].id), email: "amani@students.cavendish.ac.ug", name: "Amani", role: "student" };
  const s = await exec(
    "insert into students (user_id, student_number, full_name, email, nationality_code) values ($1, 'CU1', 'Amani', 'amani@students.cavendish.ac.ug', 'KE') returning id",
    [amani.id],
  );
  studentId = String(s.rows[0].id);
});

const jpeg = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: "#8899aa" } }).jpeg().toBuffer();
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

async function upload(user: AppUser, bytes: Uint8Array, docType = "student_id", page = 1) {
  const signed = await signUpload(user, { docType, page, sizeBytes: bytes.byteLength, sha256: sha(bytes) }, deps());
  if (!signed.ok) return signed;
  mem.put(signed.key, bytes);
  return confirmUpload(user, { key: signed.key, docType, page, sha256: sha(bytes) }, deps());
}

test("signing gives a 60-second link for the student's own key, sized exactly", async () => {
  const bytes = await jpeg(1200, 900);
  const r = await signUpload(amani, { docType: "student_id", page: 1, sizeBytes: bytes.byteLength, sha256: sha(bytes) }, deps());
  expect(r).toMatchObject({ ok: true });
  if (!r.ok) return;
  expect(r.key).toMatch(new RegExp(`^students/${studentId}/student_id/[0-9a-f-]{36}\\.jpg$`));
  expect(r.url).toContain(`len=${bytes.byteLength}`);
});

test.each([
  [{ docType: "student_id", page: 1, sizeBytes: 1048577 }, "This photo is too large. Take it again; your phone will shrink it."],
  [{ docType: "exam_results", page: 1, sizeBytes: 1000 }, "That document is not on your list."],
  [{ docType: "student_id", page: 2, sizeBytes: 1000 }, "That document is not on your list."],
  [{ docType: "made_up", page: 1, sizeBytes: 1000 }, "That document is not on your list."],
])("signing refuses %o", async (input, error) => {
  expect(await signUpload(amani, { ...input, sha256: "a".repeat(64) }, deps())).toEqual({ ok: false, error });
});

test("a student without a profile cannot upload", async () => {
  await exec("delete from students");
  expect(await signUpload(amani, { docType: "student_id", page: 1, sizeBytes: 1000, sha256: "a".repeat(64) }, deps())).toEqual({
    ok: false,
    error: "Fill in your profile first.",
  });
});

test("a good photo is stored, recorded and audited", async () => {
  const r = await upload(amani, await jpeg(1600, 1200));
  expect(r).toMatchObject({ ok: true });
  const docs = await listDocuments(studentId, exec);
  expect(docs).toEqual([expect.objectContaining({ docType: "student_id", page: 1, version: 1, status: "uploaded" })]);
  const audit = (await exec("select action, meta from audit_log where action = 'document.upload'")).rows;
  expect(audit).toEqual([{ action: "document.upload", meta: { docType: "student_id", page: 1, version: 1 } }]);
});

test("a second upload of the same page supersedes the first", async () => {
  await upload(amani, await jpeg(1600, 1200));
  await upload(amani, await jpeg(1500, 1000));
  const docs = await listDocuments(studentId, exec);
  expect(docs.map((d) => [d.version, d.status])).toEqual([
    [2, "uploaded"],
    [1, "superseded"],
  ]);
});

test("a PDF disguised as a photo is deleted and refused", async () => {
  const pdf = new TextEncoder().encode("%PDF-1.7\n" + "x".repeat(2000));
  const r = await upload(amani, pdf);
  expect(r).toEqual({ ok: false, error: "This is a PDF. Take a photo of the page instead, or choose a JPG from your gallery." });
  expect(mem.objects.size).toBe(0);
  expect(await listDocuments(studentId, exec)).toEqual([]);
});

test("a photo that was not shrunk on the phone is refused", async () => {
  expect(await upload(amani, await jpeg(700, 500))).toEqual({
    ok: false,
    error: "This photo is too small to read. Move closer so the page fills the frame.",
  });
  expect(await upload(amani, await jpeg(2000, 1500))).toEqual({
    ok: false,
    error: "This photo was not prepared on your phone. Take it again in Visa Desk.",
  });
  expect(mem.objects.size).toBe(0);
});

test("a changed file (hash mismatch) is refused", async () => {
  const bytes = await jpeg(1200, 900);
  const signed = await signUpload(amani, { docType: "student_id", page: 1, sizeBytes: bytes.byteLength, sha256: sha(bytes) }, deps());
  if (!signed.ok) throw new Error("sign failed");
  mem.put(signed.key, await jpeg(1201, 900));
  expect(await confirmUpload(amani, { key: signed.key, docType: "student_id", page: 1, sha256: sha(bytes) }, deps())).toEqual({
    ok: false,
    error: "The photo changed on the way. Try again.",
  });
});

test("confirming a key that belongs to someone else is refused", async () => {
  const r = await confirmUpload(amani, { key: "students/other/student_id/x.jpg", docType: "student_id", page: 1, sha256: "a".repeat(64) }, deps());
  expect(r).toEqual({ ok: false, error: "We did not receive the photo. Try again." });
});

test("only the owner and staff get a link; staff views are audited", async () => {
  await upload(amani, await jpeg(1600, 1200));
  const [doc] = await listDocuments(studentId, exec);
  expect(await documentUrl(amani, doc.id, deps())).toMatch(/exp=300$/);

  const other = await exec("insert into users (auth_user_id, email, role, name) values ('b', 'b@students.cavendish.ac.ug', 'student', 'B') returning id");
  const bob: AppUser = { id: String(other.rows[0].id), email: "b@students.cavendish.ac.ug", name: "B", role: "student" };
  expect(await documentUrl(bob, doc.id, deps())).toBeNull();

  const o = await exec("insert into users (auth_user_id, email, role, name) values ('o', 'o@cavendish.ac.ug', 'officer', 'O') returning id");
  const officer: AppUser = { id: String(o.rows[0].id), email: "o@cavendish.ac.ug", name: "O", role: "officer" };
  expect(await documentUrl(officer, doc.id, deps())).toMatch(/exp=300$/);
  expect((await exec("select count(*)::int as n from audit_log where action = 'document.view'")).rows[0].n).toBe(1);
});

test("the first confirmed photo opens a renewal case", async () => {
  await upload(amani, await jpeg(1600, 1200));
  expect((await exec("select status from renewal_cases")).rows).toEqual([{ status: "documents_pending" }]);
});
