import { createHash, randomUUID } from "node:crypto";
import sharp, { type Metadata } from "sharp";
import { requiredSlots, type UploadedDoc } from "@/domain/documents/checklist";
import { MAX_LONG_EDGE, MIN_LONG_EDGE } from "@/domain/documents/quality";
import { audit } from "@/server/audit/audit";
import type { AppUser } from "@/server/auth/resolve";
import { syncCase } from "@/server/cases/cases";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/** The private bucket, as the upload flow needs it. The real one is S3; tests use memory. */
export interface Storage {
  presignPut(key: string, o: { contentType: string; contentLength: number; expiresIn: number }): Promise<string>;
  presignGet(key: string, expiresIn: number): Promise<string>;
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
}

type Deps = { exec: Exec; storage: Storage };
type Fail = { ok: false; error: string };

export const MAX_BYTES = 1_048_576;
const PUT_SECONDS = 60;
const GET_SECONDS = 300;

const MSG = {
  noProfile: "Fill in your profile first.",
  notOnList: "That document is not on your list.",
  tooLarge: "This photo is too large. Take it again; your phone will shrink it.",
  notReceived: "We did not receive the photo. Try again.",
  changed: "The photo changed on the way. Try again.",
  pdf: "This is a PDF. Take a photo of the page instead, or choose a JPG from your gallery.",
  notPhoto: "This file is not a photo. Take a photo of the page, or choose a JPG from your gallery.",
  tooSmall: "This photo is too small to read. Move closer so the page fills the frame.",
  notPrepared: "This photo was not prepared on your phone. Take it again in Visa Desk.",
};

async function studentFor(user: AppUser, exec: Exec) {
  if (user.role !== "student") return null;
  const row = (await exec("SELECT id, is_continuing FROM students WHERE user_id = $1 AND is_active", [user.id])).rows[0];
  return row ? { id: String(row.id), isContinuing: Boolean(row.is_continuing) } : null;
}

const onList = (isContinuing: boolean, docType: string, page: number) =>
  requiredSlots(isContinuing).some((s) => s.docType === docType && s.page === page);

/** Step 1: a signed PUT link for one compressed photo (TECHNICAL-DESIGN section 5, upload step 2). */
export async function signUpload(
  user: AppUser,
  input: { docType: string; page: number; sizeBytes: number; sha256: string },
  { exec, storage }: Deps,
): Promise<{ ok: true; key: string; url: string } | Fail> {
  const student = await studentFor(user, exec);
  if (!student) return { ok: false, error: MSG.noProfile };
  if (!onList(student.isContinuing, input.docType, input.page)) return { ok: false, error: MSG.notOnList };
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes < 1 || input.sizeBytes > MAX_BYTES) return { ok: false, error: MSG.tooLarge };
  if (!/^[0-9a-f]{64}$/.test(input.sha256)) return { ok: false, error: MSG.changed };
  const key = `students/${student.id}/${input.docType}/${randomUUID()}.jpg`;
  const url = await storage.presignPut(key, { contentType: "image/jpeg", contentLength: input.sizeBytes, expiresIn: PUT_SECONDS });
  return { ok: true, key, url };
}

/** Step 2: verify what arrived in the bucket, then record it. Anything invalid is deleted. */
export async function confirmUpload(
  user: AppUser,
  input: { key: string; docType: string; page: number; sha256: string },
  { exec, storage }: Deps,
): Promise<{ ok: true; id: string } | Fail> {
  const student = await studentFor(user, exec);
  if (!student) return { ok: false, error: MSG.noProfile };
  const prefix = `students/${student.id}/${input.docType}/`;
  if (!input.key.startsWith(prefix) || !/^[0-9a-f-]{36}\.jpg$/.test(input.key.slice(prefix.length))) {
    return { ok: false, error: MSG.notReceived };
  }
  if (!onList(student.isContinuing, input.docType, input.page)) return { ok: false, error: MSG.notOnList };

  const bytes = await storage.get(input.key);
  if (!bytes) return { ok: false, error: MSG.notReceived };
  const refuse = async (error: string): Promise<Fail> => {
    await storage.delete(input.key);
    return { ok: false, error };
  };

  if (bytes.byteLength > MAX_BYTES) return refuse(MSG.tooLarge);
  if (createHash("sha256").update(bytes).digest("hex") !== input.sha256) return refuse(MSG.changed);
  if (new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-") return refuse(MSG.pdf);

  let meta: Metadata;
  try {
    meta = await sharp(bytes).metadata();
  } catch {
    return refuse(MSG.notPhoto);
  }
  if (meta.format !== "jpeg" || !meta.width || !meta.height) return refuse(MSG.notPhoto);
  const long = Math.max(meta.width, meta.height);
  if (long < MIN_LONG_EDGE) return refuse(MSG.tooSmall);
  if (long > MAX_LONG_EDGE) return refuse(MSG.notPrepared);

  const prev = await exec(
    `SELECT COALESCE(max(version), 0)::int AS v FROM documents WHERE student_id = $1 AND doc_type = $2 AND page = $3`,
    [student.id, input.docType, input.page],
  );
  const version = Number(prev.rows[0].v) + 1;
  await exec(
    `UPDATE documents SET status = 'superseded'
      WHERE student_id = $1 AND doc_type = $2 AND page = $3 AND status <> 'superseded'`,
    [student.id, input.docType, input.page],
  );
  const { rows } = await exec(
    `INSERT INTO documents (student_id, doc_type, page, version, storage_key, size_bytes, width, height, sha256)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [student.id, input.docType, input.page, version, input.key, bytes.byteLength, meta.width, meta.height, input.sha256],
  );
  const id = String(rows[0].id);
  await audit(
    { actorId: user.id, action: "document.upload", entity: "documents", entityId: id, meta: { docType: input.docType, page: input.page, version } },
    exec,
  );
  await syncCase(student.id, exec);
  return { ok: true, id };
}

/** A 5-minute view link for the owner (latest versions only) or any staff member; null means "not found". */
export async function documentUrl(user: AppUser, documentId: string, { exec, storage }: Deps): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/.test(documentId)) return null;
  const row = (
    await exec(
      `SELECT d.storage_key, d.status, s.user_id FROM documents d JOIN students s ON s.id = d.student_id WHERE d.id = $1`,
      [documentId],
    )
  ).rows[0];
  if (!row) return null;
  if (user.role === "student") {
    if (row.user_id !== user.id || row.status === "superseded") return null;
  } else {
    await audit({ actorId: user.id, action: "document.view", entity: "documents", entityId: documentId }, exec);
  }
  return storage.presignGet(String(row.storage_key), GET_SECONDS);
}

/** Every version of a student's documents, newest version first within each page. */
export async function listDocuments(studentId: string, exec: Exec): Promise<UploadedDoc[]> {
  const { rows } = await exec(
    `SELECT id, doc_type, page, version, status, reject_reasons, reject_note, uploaded_at
       FROM documents WHERE student_id = $1 ORDER BY doc_type, page, version DESC`,
    [studentId],
  );
  return rows.map((r) => ({
    id: String(r.id),
    docType: String(r.doc_type),
    page: Number(r.page),
    version: Number(r.version),
    status: r.status as UploadedDoc["status"],
    rejectReasons: (r.reject_reasons as string[] | null) ?? null,
    rejectNote: (r.reject_note as string | null) ?? null,
    uploadedAt: new Date(r.uploaded_at as string).toISOString(),
  }));
}
