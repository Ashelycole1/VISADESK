"use client";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Menu, X } from "lucide-react";
import type { AppUser } from "@/server/auth/resolve";
import { Sidebar } from "./Sidebar";

/** Staff navigation on phones: a navy bar with a menu button that opens the sidebar as a drawer. */
export function MobileNav({ user, counts }: { user: AppUser; counts: { queue?: number; review?: number } }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  // Close the drawer after navigating.
  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-navy px-2 text-white md:hidden">
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label="Open menu"
        aria-controls="drawer-nav"
        className="grid size-11 place-items-center rounded-lg hover:bg-white/10"
      >
        <Menu aria-hidden="true" className="size-[22px]" strokeWidth={1.75} />
      </button>
      <Image loading="eager" src="/brand/cuu-crest.svg" alt="Cavendish University Uganda" width={28} height={28} className="h-7 w-auto" />
      <span className="font-display">Visa Desk</span>

      <dialog
        ref={dialog}
        aria-label="Menu"
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-navy p-0 backdrop:bg-ink/50"
      >
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Close menu"
          className="absolute top-3 right-3 z-10 grid size-11 place-items-center rounded-lg text-silver-pale hover:bg-white/10 hover:text-white"
        >
          <X aria-hidden="true" className="size-[22px]" strokeWidth={1.75} />
        </button>
        <Sidebar user={user} counts={counts} inDrawer />
      </dialog>
    </header>
  );
}
