import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="grid min-h-screen md:grid-cols-[minmax(320px,5fr)_7fr]">
      <aside
        data-testid="brand-panel"
        className="flex flex-col justify-between bg-navy px-8 py-10 text-white md:px-12 md:py-14"
      >
        <Image src="/brand/cuu-logo.svg" alt="Cavendish University Uganda" width={220} height={64} priority />
        <div className="mt-10 max-w-sm">
          <p className="font-display text-2xl leading-snug">Visa Desk</p>
          <p className="mt-3 text-navy-100">
            Student passes for international students, from the Office of the Dean of Students.
          </p>
        </div>
      </aside>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl text-ink">Sign in</h1>
          <p className="mt-2 text-muted">Use your Cavendish email address.</p>
          <Suspense>
            <SignInForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
