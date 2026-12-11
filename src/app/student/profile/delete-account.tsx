"use client";
import { useState, useTransition } from "react";
import { ConfirmButton } from "@/components/ui/ConfirmDialog";
import { deleteAccountAction } from "./actions";

/** The student removes their account. Asked twice in effect: the button, then a plain warning. */
export function DeleteAccount() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <section aria-labelledby="delete-h" className="rounded-2xl border border-red/30 bg-white p-5 lg:p-7">
      <h2 id="delete-h" className="font-display text-lg text-ink">
        Delete your account
      </h2>
      <p className="mt-1.5 text-ink-2">
        This removes your profile, your pass details and every photo you sent. The office will no longer track your pass or remind
        you before it ends.
      </p>
      <ConfirmButton
        disabled={pending}
        title="Delete your account?"
        body={
          <>
            <p>Your profile, pass details and photos are deleted now. This cannot be undone.</p>
            <p className="mt-2">If a renewal is in progress, tell the Dean of Students office first.</p>
          </>
        }
        confirmLabel="Yes, delete my account"
        busy={pending}
        onConfirm={() =>
          start(async () => {
            const r = await deleteAccountAction();
            if (r && !r.ok) setError(r.error);
          })
        }
        className="mt-4 h-12 w-full rounded-xl border border-red font-medium text-red hover:bg-red-bg disabled:opacity-60 lg:w-auto lg:px-8"
      >
        {pending ? "Deleting…" : "Delete my account"}
      </ConfirmButton>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red">
          {error}
        </p>
      )}
    </section>
  );
}
