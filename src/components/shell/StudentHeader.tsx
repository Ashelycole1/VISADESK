import Image from "next/image";
import Link from "next/link";
import type { AppUser } from "@/server/auth/resolve";
import { initials } from "./initials";

/** The student's navy header: crest, product name, avatar to profile, and the page title. */
export function StudentHeader({ user, title }: { user: AppUser; title: string }) {
  return (
    <header className="bg-navy px-5 pt-4 pb-6 text-white">
      <div className="mx-auto flex max-w-xl items-center gap-2.5">
        <Image loading="eager" src="/brand/cuu-crest.svg" alt="Cavendish University Uganda" width={30} height={30} className="h-[30px] w-auto" />
        <span className="font-display text-base">Visa Desk</span>
        <Link
          href="/student/profile"
          aria-label="Profile and settings"
          className="ml-auto grid size-10 place-items-center rounded-full bg-white text-sm font-medium text-navy"
        >
          {initials(user.name)}
        </Link>
      </div>
      <h1 className="mx-auto mt-5 max-w-xl font-display text-2xl leading-[30px]">{title}</h1>
    </header>
  );
}
