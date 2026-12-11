"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { ConfirmButton } from "@/components/ui/ConfirmDialog";

const LONG_EDGE = 1024;
const OFFLINE = "The photo did not send. Check your internet connection and try again.";

/** Shrinks the picked photo on the phone, so a 10 MB camera picture sends as about 150 KB. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, LONG_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file; // The server says if it cannot read it.
  }
}

/** The student's profile picture with add, change and remove. */
export function PhotoPicker({ name, email, src, hasProfile }: { name: string; email: string; src: string | null; hasProfile: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(init: RequestInit) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/profile/photo", init);
      const r = (await res.json().catch(() => ({ ok: false, error: OFFLINE }))) as { ok: boolean; error?: string };
      if (!r.ok) setError(r.error ?? OFFLINE);
      else router.refresh();
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  async function picked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const body = new FormData();
    body.append("photo", await shrink(file), "photo.jpg");
    await send({ method: "POST", body });
  }

  const button = "h-10 rounded-lg border border-line-2 px-3.5 text-sm font-medium text-ink hover:bg-navy-50 disabled:opacity-60";
  return (
    <section aria-label="Profile photo" className="rounded-2xl border border-line bg-white p-5 lg:p-6">
      <div className="flex items-center gap-4">
        <div className="relative">
          <Avatar name={name || "you"} src={src} size="lg" />
          {busy && <span className="absolute inset-0 grid place-items-center rounded-full bg-white/70 text-xs text-ink">Sending…</span>}
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-lg text-ink">{name || "Your name"}</p>
          <p className="truncate text-sm text-ink-2">{email}</p>
        </div>
      </div>
      {hasProfile ? (
        <div className="mt-4 flex flex-wrap gap-2.5">
          <input ref={input} type="file" accept="image/*" onChange={picked} className="sr-only" tabIndex={-1} aria-hidden="true" />
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className={`${button} inline-flex items-center gap-2`}>
            <Camera aria-hidden="true" className="size-4" />
            {src ? "Change photo" : "Add a photo"}
          </button>
          {src && (
            <ConfirmButton
              disabled={busy}
              title="Remove your photo?"
              body="The office will see a blank picture until you add a new one."
              confirmLabel="Remove photo"
              onConfirm={() => void send({ method: "DELETE" })}
              className={button}
            >
              Remove
            </ConfirmButton>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Save your profile below, then you can add a photo.</p>
      )}
      <p className="mt-3 text-sm text-muted">A clear photo of your face helps the office recognise you. Only you and the office see it.</p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red">
          {error}
        </p>
      )}
    </section>
  );
}
