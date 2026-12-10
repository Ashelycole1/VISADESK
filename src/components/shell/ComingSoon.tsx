import Link from "next/link";
import { Hammer } from "lucide-react";

/** An honest, finished-looking placeholder for a section that a later update builds. */
export function ComingSoon({ title, what, back }: { title: string; what: string; back: { href: string; label: string } }) {
  return (
    <>
      <h1 className="font-display text-[26px] leading-8 text-ink">{title}</h1>
      <section aria-label={`${title}: coming soon`} className="mt-6 max-w-2xl rounded-xl border border-line p-6">
        <div className="flex gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy-50">
            <Hammer aria-hidden="true" className="size-5 text-navy" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-medium text-ink">Arriving in a later update</h2>
            <p className="mt-1 text-ink-2">{what}</p>
            <Link href={back.href} className="mt-4 inline-flex h-11 items-center rounded-lg border border-line-2 px-4 text-sm font-medium text-ink hover:bg-navy-50">
              {back.label}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
