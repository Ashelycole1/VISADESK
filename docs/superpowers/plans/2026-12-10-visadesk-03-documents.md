# Plan 3: Documents and Image Pipeline

**Goal:** Students photograph their documents on the phone; each photo is checked and compressed on the phone, uploaded straight to the private bucket with a 60-second signed link, verified on the server, and shown as a checklist with statuses.

**Spec:** `docs/PRD.md` FR-7 to FR-15a; `docs/TECHNICAL-DESIGN.md` section 5; copy from `docs/brand-ui.md` section 11.

**Architecture:** pure rules in `src/domain/documents/` (checklist status, image quality maths); server logic in `src/server/documents/` with storage injected (`Storage` interface) so tests run on PGlite with an in-memory store; AWS S3 client (`forcePathStyle: true`) for the real bucket, because the presigned PUT must sign the exact `ContentLength`; route handlers for the browser (`/api/uploads/sign`, `/api/documents/confirm`, `/api/documents/[id]/url`); a client capture sheet on the Documents tab.

## Global Constraints
- Inputs: JPEG, PNG, HEIC/HEIF, WebP. Everything else refused: "This is a PDF. Take a photo of the page instead, or choose a JPG from your gallery."
- Long edge under 800 px refused ("This photo is too small to read. Move closer so the page fills the frame."); downscale to at most 1600 px; JPEG, target <= 400 KB, server cap 1 MB.
- Warnings (Retake / Use anyway): mean luminance < 60 "too dark"; Laplacian variance < 60 "looks blurry".
- Key `students/{studentId}/{docType}/{uuid}.jpg`; signed PUT 60 s with ContentType image/jpeg and exact ContentLength; signed GET 5 min.
- Confirm: decode with sharp, format jpeg, long edge 800–1600, SHA-256 matches; else delete the object and say why. Previous version of the same doc/page becomes `superseded`. Audit `document.upload`; staff viewing writes `document.view`.
- Exam results only for continuing students; admission letter has 2 pages.

## Tasks
1. **Checklist rules** (`src/domain/documents/checklist.ts`): `requiredSlots(isContinuing)` → `{docType,label,hint,page,pages}[]`; `checklist(slots, docs)` → per slot `missing | uploaded | approved | rejected` (+ reasons) from the latest non-superseded version. Tests first.
2. **Image quality maths** (`src/domain/documents/quality.ts`): `meanLuminance(gray)`, `laplacianVariance(gray, w, h)`, `fitWithin(w, h, max)`, `checkPhoto({w,h,lum,blur})` → `{ error? , warnings[] }`. Tests first.
3. **Server upload flow** (`src/server/documents/uploads.ts`): `signUpload(user, input, deps)`, `confirmUpload(user, input, deps)`, `documentUrl(user, id, deps)`, `listDocuments(studentId, exec)`; `Storage` interface with an S3 implementation (`src/server/documents/storage.ts`). Tests with PGlite + in-memory storage + sharp-made JPEGs: wrong type, too small, too big, hash mismatch, superseding, another student's document → not found.
4. **Route handlers** for sign, confirm and view URL.
5. **Capture sheet** (client): camera + gallery inputs, decode (HEIC via lazy `heic2any`), checks, compress with `browser-image-compression`, preview "4.2 MB → 312 KB", Retake / Use this photo, SHA-256, sign → PUT → confirm, progress and errors.
6. **Documents tab**: checklist with statuses, progress ("3 of 8 photos"), latest photo thumbnails through signed links, "Add photo" / "Replace" per slot.

## Review Focus
- A student asking for another student's document id gets "not found", never the link.
- A forged `.jpg` that is really a PDF is deleted on confirm.
- A second upload of the same page supersedes the first and the student sees only the latest.
- A continuing flag change adds or removes the exam results slot without losing uploads.
- Upload of a 1 MB + 1 byte file is refused before signing.
