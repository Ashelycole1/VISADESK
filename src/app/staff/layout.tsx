import Image from "next/image";
import { Suspense } from "react";
import { Sidebar } from "@/components/shell/Sidebar";
import { requireRole } from "@/server/auth/session";

async function StaffShell({ children }: { children: React.ReactNode }) {
  const user = await requireRole("officer", "admin", "auditor");
  return (
    <div className="flex min-h-screen">
      <div className="hidden md:block">
        <Sidebar user={user} counts={{}} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 bg-navy px-4 text-white md:hidden">
          <Image src="/brand/cuu-crest.svg" alt="Cavendish University Uganda" width={28} height={28} className="h-7 w-auto" />
          <span className="font-display">Visa Desk</span>
          <a href="/sign-out" className="ml-auto inline-flex h-11 items-center px-2 text-sm">
            Sign out
          </a>
        </header>
        <main className="flex-1 px-5 py-8 md:px-10 md:py-10">{children}</main>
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
