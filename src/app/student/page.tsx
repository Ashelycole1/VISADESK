import { Suspense } from "react";
import { requireRole } from "@/server/auth/session";

// Placeholder until Task 8 adds the student shell.
async function Welcome() {
  const user = await requireRole("student");
  return <p className="mt-2 text-muted">Signed in as {user.name} ({user.email}).</p>;
}

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="font-display text-3xl text-ink">Your student pass</h1>
      <Suspense>
        <Welcome />
      </Suspense>
      <a href="/sign-out" className="mt-6 inline-block font-medium text-navy underline-offset-4 hover:underline">
        Sign out
      </a>
    </main>
  );
}
