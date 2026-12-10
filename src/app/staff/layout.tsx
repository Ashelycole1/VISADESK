import { Suspense } from "react";
import { MobileNav } from "@/components/shell/MobileNav";
import { CommandSearch } from "@/components/staff/CommandSearch";
import { Sidebar } from "@/components/shell/Sidebar";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { reviewCount } from "@/server/documents/review";

async function StaffShell({ children }: { children: React.ReactNode }) {
  const user = await requireRole("officer", "admin", "auditor");
  const counts = { review: await reviewCount(exec) };
  return (
    <div className="flex min-h-screen">
      <div className="hidden md:block">
        <Sidebar user={user} counts={counts} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav user={user} counts={counts} />
        <main className="relative min-w-0 flex-1 px-5 py-8 md:px-10 md:py-10">
          <div className="absolute top-8 right-10 hidden md:block">
            <CommandSearch />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <StaffShell>{children}</StaffShell>
    </Suspense>
  );
}
