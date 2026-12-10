import Link from "next/link";

/** An honest placeholder for a section that a later update builds. */
export function ComingSoon({ title, what, back }: { title: string; what: string; back: { href: string; label: string } }) {
  return (
    <section aria-labelledby="cs-h" className="max-w-xl">
      <h1 id="cs-h" className="font-display text-[26px] leading-8 text-ink">
        {title}
      </h1>
      <p className="mt-3 text-ink-2">{what}</p>
      <p className="mt-2 text-sm text-muted">This part of Visa Desk is being built and arrives in a later update.</p>
      <Link href={back.href} className="mt-6 inline-flex font-medium text-navy underline-offset-4 hover:underline">
        {back.label}
      </Link>
    </section>
  );
}
