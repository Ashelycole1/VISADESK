"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, Images, LoaderCircle, Sun, TriangleAlert, X } from "lucide-react";
import { slotName, type Slot } from "@/domain/documents/checklist";
import { ACCEPT } from "@/domain/documents/file-type";
import { formatBytes } from "@/domain/documents/quality";
import { preparePhoto, type PreparedPhoto } from "@/lib/photo/prepare";
import { sendPhoto } from "@/lib/photo/send";

type Step =
  | { at: "choose"; error?: string }
  | { at: "working" }
  | { at: "preview"; photo: PreparedPhoto; url: string; error?: string }
  | { at: "sending"; photo: PreparedPhoto; url: string };

const VERB = { add: "Add", retake: "Retake", replace: "Replace" } as const;

const pickClass =
  "flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus";

/** Photograph one page of one document: pick, check on the phone, preview, send (PRD FR-7 to FR-14). */
export function CaptureSheet({ slot, action, quiet = false }: { slot: Slot; action: keyof typeof VERB; quiet?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [step, setStep] = useState<Step>({ at: "choose" });
  const name = slotName(slot);

  // Free the preview's memory when it is replaced or the sheet goes away.
  const url = "url" in step ? step.url : null;
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  function close() {
    dialog.current?.close();
    setStep({ at: "choose" });
  }

  async function picked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setStep({ at: "working" });
    const r = await preparePhoto(file);
    setStep(r.ok ? { at: "preview", photo: r.photo, url: URL.createObjectURL(r.photo.blob) } : { at: "choose", error: r.error });
  }

  async function send(photo: PreparedPhoto, url: string) {
    setStep({ at: "sending", photo, url });
    const r = await sendPhoto(slot.docType, slot.page, photo);
    if (!r.ok) return setStep({ at: "preview", photo, url, error: r.error });
    close();
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`${VERB[action]} photo of ${name}`}
        className={
          action === "replace"
            ? "mt-1 inline-flex h-11 items-center text-sm font-medium text-navy underline underline-offset-4 hover:text-navy-hover"
            : quiet
              ? "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line-2 px-4 text-sm font-medium text-navy hover:bg-navy-50"
              : "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-navy px-4 text-sm font-medium text-white hover:bg-navy-hover"
        }
      >
        {action !== "replace" && <Camera aria-hidden="true" className="size-4" strokeWidth={2} />}
        {VERB[action]}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={`cap-${slot.docType}-${slot.page}`}
        onClose={() => setStep({ at: "choose" })}
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-2xl bg-white p-0 text-ink backdrop:bg-navy-deep/60 md:m-auto md:max-w-md md:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div>
            <h2 id={`cap-${slot.docType}-${slot.page}`} className="font-display text-lg text-ink">
              {name}
            </h2>
            <p className="text-sm text-ink-2">{slot.hint}</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="-mr-2 -mt-1 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-navy-50">
            <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          {step.at === "choose" && (
            <>
              {step.error && (
                <p role="alert" className="mb-4 flex gap-2.5 rounded-xl bg-red-bg p-3.5 text-sm text-red">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
                  {step.error}
                </p>
              )}
              <ul className="grid gap-2.5 text-sm text-ink-2">
                <li className="flex gap-2.5">
                  <Check aria-hidden="true" className="size-4 shrink-0 translate-y-0.5 text-green" strokeWidth={2.25} />
                  Lay the page flat, with all four corners inside the photo
                </li>
                <li className="flex gap-2.5">
                  <Check aria-hidden="true" className="size-4 shrink-0 translate-y-0.5 text-green" strokeWidth={2.25} />
                  Every word and stamp can be read
                </li>
                <li className="flex gap-2.5">
                  <Sun aria-hidden="true" className="size-4 shrink-0 translate-y-0.5 text-amber-dot" strokeWidth={2} />
                  Daylight or a bright room, no shadow across the page
                </li>
              </ul>
              <div className="mt-5 grid gap-2.5">
                <label className={`${pickClass} bg-navy text-white hover:bg-navy-hover`}>
                  <Camera aria-hidden="true" className="size-5" strokeWidth={1.75} />
                  Take photo
                  <input type="file" accept={ACCEPT} capture="environment" onChange={picked} className="sr-only" />
                </label>
                <label className={`${pickClass} border border-line-2 text-ink hover:bg-navy-50`}>
                  <Images aria-hidden="true" className="size-5" strokeWidth={1.75} />
                  Choose from gallery
                  <input type="file" accept={ACCEPT} onChange={picked} className="sr-only" />
                </label>
              </div>
            </>
          )}

          {step.at === "working" && (
            <p role="status" className="flex items-center justify-center gap-2.5 py-14 text-ink-2">
              <LoaderCircle aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" strokeWidth={2} />
              Getting the photo ready
            </p>
          )}

          {(step.at === "preview" || step.at === "sending") && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- a local blob preview, not an optimisable asset */}
              <img
                src={step.url}
                alt={`Your photo of ${name}`}
                width={step.photo.width}
                height={step.photo.height}
                className="max-h-[42dvh] w-full rounded-xl border border-line bg-navy-50 object-contain"
              />
              <p className="mt-2 text-center text-sm text-muted">
                {formatBytes(step.photo.originalBytes)} → {formatBytes(step.photo.finalBytes)}
              </p>
              {step.photo.warnings.map((w) => (
                <p key={w} className="mt-3 flex gap-2.5 rounded-xl bg-amber-bg p-3.5 text-sm text-amber">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
                  {w}
                </p>
              ))}
              {step.at === "preview" && step.error && (
                <p role="alert" className="mt-3 flex gap-2.5 rounded-xl bg-red-bg p-3.5 text-sm text-red">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
                  {step.error}
                </p>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={step.at === "sending"}
                  onClick={() => setStep({ at: "choose" })}
                  className="flex h-12 items-center justify-center gap-2 rounded-xl border border-line-2 font-medium text-ink hover:bg-navy-50 disabled:opacity-50"
                >
                  <Camera aria-hidden="true" className="size-5" strokeWidth={1.75} />
                  Retake
                </button>
                <button
                  type="button"
                  disabled={step.at === "sending"}
                  onClick={() => send(step.photo, step.url)}
                  className="flex h-12 items-center justify-center gap-2 rounded-xl bg-navy font-medium text-white hover:bg-navy-hover disabled:opacity-70"
                >
                  {step.at === "sending" ? (
                    <>
                      <LoaderCircle aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" strokeWidth={2} />
                      Sending
                    </>
                  ) : step.photo.warnings.length ? (
                    "Use anyway"
                  ) : (
                    "Use this photo"
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
