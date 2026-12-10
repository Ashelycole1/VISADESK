"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { authClient } from "@/server/auth/client";
import { DEFAULT_ALLOWED_DOMAINS, isAllowedEmail } from "@/server/auth/domains";

const REFUSALS: Record<string, string> = {
  domain: "Use your Cavendish university email.",
  inactive: "Your account is switched off. Contact the Dean of Students office.",
  idle: "You were signed out after 8 hours without activity. Sign in again to carry on.",
};

type Step = "email" | "code";

export function SignInForm() {
  // Read in the browser, so the form itself is part of the page's HTML and shows before scripts load on slow networks.
  const reason = useSyncExternalStore(
    () => () => undefined,
    () => new URLSearchParams(window.location.search).get("error") ?? "",
    () => "",
  );
  const refusal = REFUSALS[reason];
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function google() {
    setError(null);
    setBusy(true);
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: "/home" });
    if (error) {
      setError("Google sign-in did not start. Try again, or get a code by email.");
      setBusy(false);
    }
  }

  async function sendCode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const address = email.trim().toLowerCase();
    if (!isAllowedEmail(address, DEFAULT_ALLOWED_DOMAINS)) {
      setError(REFUSALS.domain);
      return;
    }
    setBusy(true);
    const { error } = await authClient.emailOtp.sendVerificationOtp({ email: address, type: "sign-in" });
    setBusy(false);
    if (error) return setError(error.status === 429 ? "Too many codes asked for. Wait an hour, then try again." : "We could not send a code. Wait a minute and try again.");
    setEmail(address);
    setStep("code");
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error } = await authClient.signIn.emailOtp({ email, otp: code.trim() });
    if (error) {
      setBusy(false);
      return setError("That code did not work. Check it, or send a new one.");
    }
    // A full page load, so the next page starts with its own security policy (the photo pages need a wider one).
    window.location.replace("/home");
  }

  const message = error ?? refusal;

  return (
    <div className="mt-8 space-y-6">
      {message && (
        <p role="alert" className="rounded-md border border-red/20 bg-red-bg px-4 py-3 text-sm text-red">
          {message}
        </p>
      )}

      {step === "email" ? (
        <>
          <button
            type="button"
            onClick={google}
            disabled={busy}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-md bg-navy font-medium text-white transition-colors hover:bg-navy-hover disabled:opacity-60"
          >
            <GoogleMark />
            Continue with Google
          </button>

          <div className="flex items-center gap-3 text-sm text-muted">
            <span className="h-px flex-1 bg-line" />
            Or get a code by email
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={sendCode} className="space-y-3" noValidate>
            <label htmlFor="email" className="block text-sm font-medium text-ink-2">
              University email
            </label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@cavendish.ac.ug"
              className="h-12 w-full rounded-md border border-line-2 px-3 text-ink placeholder:text-muted focus:border-focus"
            />
            <button
              type="submit"
              disabled={busy || !email.trim()}
              className="h-12 w-full rounded-md border border-line-2 bg-surface font-medium text-navy transition-colors hover:bg-navy-50 disabled:opacity-60"
            >
              {busy ? "Sending…" : "Send me a code"}
            </button>
          </form>
        </>
      ) : (
        <form onSubmit={verify} className="space-y-3" noValidate>
          <label htmlFor="code" className="block text-sm font-medium text-ink-2">
            Enter the 6-digit code we sent to {email}
          </label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="h-12 w-full rounded-md border border-line-2 px-3 text-center text-xl tracking-[0.4em] text-ink focus:border-focus"
          />
          <button
            type="submit"
            disabled={busy || code.length !== 6}
            className="h-12 w-full rounded-md bg-navy font-medium text-white transition-colors hover:bg-navy-hover disabled:opacity-60"
          >
            {busy ? "Checking…" : "Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setError(null);
            }}
            className="w-full text-sm font-medium text-navy underline-offset-4 hover:underline"
          >
            Use a different email
          </button>
        </form>
      )}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
