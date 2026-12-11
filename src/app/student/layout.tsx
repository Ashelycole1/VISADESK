import { Suspense } from "react";
import { TabBar } from "@/components/shell/TabBar";
import { requireRole } from "@/server/auth/session";

async function StudentShell({ children }: { children: React.ReactNode }) {
  await requireRole("student");
  return (
    <div className="min-h-screen bg-navy-50 pb-24 lg:pb-16">
      {children}
      <TabBar />
    </div>
  );
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-navy-50" />}>
      <StudentShell>{children}</StudentShell>
    </Suspense>
  );
}
