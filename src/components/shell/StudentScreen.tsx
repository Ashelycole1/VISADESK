import { Suspense } from "react";
import type { AppUser } from "@/server/auth/resolve";
import { requireRole } from "@/server/auth/session";
import { StudentHeader } from "./StudentHeader";

async function Screen({ title, render }: { title: string; render: (user: AppUser) => Promise<React.ReactNode> | React.ReactNode }) {
  const user = await requireRole("student");
  return (
    <>
      <StudentHeader user={user} title={title} />
      <div className="mx-auto -mt-3 grid max-w-xl gap-4 px-4">{await render(user)}</div>
    </>
  );
}

/** A student page: navy header with the title, then content cards on the tinted ground. */
export function StudentScreen(props: { title: string; render: (user: AppUser) => Promise<React.ReactNode> | React.ReactNode }) {
  return (
    <Suspense fallback={<div className="h-32 bg-navy" />}>
      <Screen {...props} />
    </Suspense>
  );
}
