import { Suspense } from "react";
import type { AppUser } from "@/server/auth/resolve";
import { requireRole } from "@/server/auth/session";
import { StudentHeader } from "./StudentHeader";
import { STUDENT_PAGE } from "./student-tabs";

async function Screen({ title, render }: { title: string; render: (user: AppUser) => Promise<React.ReactNode> | React.ReactNode }) {
  const user = await requireRole("student");
  return (
    <>
      <StudentHeader user={user} title={title} />
      <div className={`${STUDENT_PAGE} mt-5 grid gap-4 lg:mt-8 lg:gap-6`}>{await render(user)}</div>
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
