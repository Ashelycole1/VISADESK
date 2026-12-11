"use client";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

type DialogProps = {
  open: boolean;
  title: string;
  body?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** "danger" for anything that removes, rejects or switches off. */
  tone?: "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * "Are you sure?" before an action that is hard to take back. Focus starts on Cancel, so Enter never
 * confirms by accident; Escape and the backdrop cancel. Rendered on <body> so no parent can clip it.
 */
export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel = "Cancel", tone = "danger", busy, onConfirm, onCancel }: DialogProps) {
  const id = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const cancelNow = useRef(onCancel);
  useEffect(() => {
    cancelNow.current = onCancel;
  });

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    cancel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        cancelNow.current();
      } else if (e.key === "Tab") {
        // Two buttons: keep focus between them.
        e.preventDefault();
        (document.activeElement === cancel.current ? confirm : cancel).current?.focus();
      }
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      before?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        aria-describedby={body ? `${id}-b` : undefined}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white p-6 text-left shadow-xl"
      >
        <h2 id={`${id}-t`} className="font-display text-lg text-ink">
          {title}
        </h2>
        {body && (
          <div id={`${id}-b`} className="mt-2 text-ink-2">
            {body}
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button ref={cancel} type="button" onClick={onCancel} className="h-11 rounded-lg border border-line-2 px-4 font-medium text-ink hover:bg-navy-50">
            {cancelLabel}
          </button>
          <button
            ref={confirm}
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`h-11 rounded-lg px-4 font-medium text-white disabled:opacity-60 ${tone === "danger" ? "bg-red hover:opacity-90" : "bg-navy hover:bg-navy-hover"}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

type ButtonProps = Omit<DialogProps, "open" | "onConfirm" | "onCancel"> & {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  /** Runs after "yes". Without it, the button submits the form it sits in (for server-action forms). */
  onConfirm?: () => void;
};

/** A button that asks first. Inside a <form action={...}>, confirming submits that form. */
export function ConfirmButton({ children, className, disabled, onConfirm, ...dialog }: ButtonProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button" disabled={disabled} onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <ConfirmDialog
        {...dialog}
        open={open}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          if (onConfirm) onConfirm();
          else trigger.current?.form?.requestSubmit();
        }}
      />
    </>
  );
}
