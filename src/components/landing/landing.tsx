import Image from "next/image";
import Link from "next/link";
import {
  DOCUMENT_TYPES,
  FEE_EXEMPT,
  FEE_USD,
  PASS_MONTHS,
  PENALTY_USD_PER_DAY,
  REMINDER_DAYS,
} from "@/domain/policy";

const OFFICE_EMAIL = "dos@cavendish.ac.ug";
const LEDGER_DAYS = [1, 7, 30, 90];

const listJoin = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const usd = (n: number) => `USD ${n.toLocaleString("en-UG")}`;

const STEPS = [
  ["Sign in", "With your Cavendish email."],
  ["Photograph your documents", `${DOCUMENT_TYPES.length} documents, straight from your phone.`],
  ["The office checks them", "You hear back if a photo needs retaking."],
  ["The office files with Immigration", "Your new end date shows in Visa Desk."],
] as const;

/** A notice section: heading in the left column, content on the right. */
function NoticeSection({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-4 border-t border-line py-10 md:grid-cols-[13rem_1fr] md:gap-10 md:py-14">
      <h2 id={id} className="font-display text-xl leading-snug text-ink">
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function CostOfLateness() {
  return (
    <section aria-labelledby="late-cost" className="border-t-2 border-navy pt-4">
      <h2 id="late-cost" className="font-display text-lg text-ink">
        Late costs {usd(PENALTY_USD_PER_DAY)} a day
      </h2>
      <table className="mt-3 w-full">
        <caption className="sr-only">What a late pass costs</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Days late</th>
            <th scope="col">You owe</th>
          </tr>
        </thead>
        <tbody>
          {LEDGER_DAYS.map((d) => (
            <tr key={d} className="border-t border-line">
              <td className="py-2.5 text-ink-2">{d === 1 ? "1 day late" : `${d} days late`}</td>
              <td className="py-2.5 text-right font-medium tabular-nums text-red">{usd(d * PENALTY_USD_PER_DAY)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Landing() {
  const exempt = listJoin(Object.values(FEE_EXEMPT));
  const months = `${PASS_MONTHS.slice(0, -1).join(", ")} or ${PASS_MONTHS[PASS_MONTHS.length - 1]}`;
  const firstReminder = Math.max(...REMINDER_DAYS);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-navy text-white">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-3 px-4 sm:px-5 md:px-10">
          <Link href="/" className="flex min-w-0 items-center gap-3 rounded-sm" aria-label="Visa Desk, Cavendish University Uganda">
            <Image src="/brand/cuu-logo.svg" alt="" width={150} height={54} priority className="h-9 w-auto sm:h-11" />
            <span className="border-l border-white/25 pl-3 font-display text-base whitespace-nowrap sm:text-lg">Visa Desk</span>
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex h-12 shrink-0 items-center rounded-md border border-white/40 px-5 text-sm font-medium transition-colors hover:bg-white hover:text-navy"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-5 md:px-10">
        <div className="grid gap-10 py-12 md:py-20 lg:grid-cols-[1fr_19rem] lg:items-end lg:gap-20">
          <section aria-labelledby="headline" className="max-w-2xl">
            <h1
              id="headline"
              className="font-display text-[2.5rem] leading-[1.08] tracking-[-0.02em] text-balance text-ink md:text-[3.5rem]"
            >
              Keep your student pass current.
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ink-2">
              Visa Desk reminds you before your pass ends, and you send your documents to the Dean of Students office from your
              phone.
            </p>
            <Link
              id="primary-sign-in"
              href="/sign-in"
              className="mt-8 inline-flex h-12 w-full items-center justify-center rounded-md bg-navy px-10 font-medium text-white transition-colors hover:bg-navy-hover sm:w-auto"
            >
              Sign in
            </Link>
          </section>
          <CostOfLateness />
        </div>

        <NoticeSection title="The rules" id="rules">
          <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-3">
            <div className="lg:border-t lg:border-line lg:pt-4">
              <dt className="text-sm text-muted">Pass fee</dt>
              <dd className="mt-1 text-ink">
                {usd(FEE_USD)} for {months} months
              </dd>
            </div>
            <div className="lg:border-t lg:border-line lg:pt-4">
              <dt className="text-sm text-muted">No fee</dt>
              <dd className="mt-1 text-ink">{exempt}</dd>
            </div>
            <div className="lg:border-t lg:border-line lg:pt-4">
              <dt className="text-sm text-muted">Reminders</dt>
              <dd className="mt-1 text-ink">By email, from {firstReminder} days before your pass ends</dd>
            </div>
          </dl>
        </NoticeSection>

        <NoticeSection title="How it works" id="steps">
          <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:gap-x-10 lg:gap-y-8">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="lg:grid lg:grid-cols-[2.75rem_1fr] lg:content-start lg:border-t lg:border-line lg:pt-4">
                <p className="font-display text-sm font-semibold tabular-nums text-navy lg:row-span-2 lg:text-[1.75rem] lg:leading-none lg:font-bold">{i + 1}</p>
                <p className="mt-1 font-medium text-ink lg:mt-0.5">{title}</p>
                <p className="mt-1 text-ink-2">{body}</p>
              </li>
            ))}
          </ol>
        </NoticeSection>

        <NoticeSection title="What to get ready" id="documents">
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {DOCUMENT_TYPES.map((d) => (
              <li key={d.code} className="border-b border-line py-3 text-ink">
                {d.label}
                {d.appliesTo === "continuing" && <span className="text-muted"> (continuing students)</span>}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-ink-2">Originals only, photographed in daylight with all four corners showing.</p>
        </NoticeSection>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-8 text-sm sm:px-5 md:flex-row md:justify-between md:px-10">
          <p className="text-ink-2">Office of the Dean of Students, Cavendish University Uganda</p>
          <a href={`mailto:${OFFICE_EMAIL}`} className="font-medium text-navy underline underline-offset-4">
            {OFFICE_EMAIL}
          </a>
        </div>
      </footer>
    </div>
  );
}
