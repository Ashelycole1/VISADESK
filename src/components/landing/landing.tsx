import Image from "next/image";
import Link from "next/link";
import {
  DOCUMENT_TYPES,
  FEE_EXEMPT,
  FEE_USD,
  OVERDUE_EVERY_DAYS,
  PASS_MONTHS,
  PENALTY_USD_PER_DAY,
  REMINDER_DAYS,
} from "@/domain/policy";

const OFFICE_EMAIL = "dos@cavendish.ac.ug";
const LEDGER_DAYS = [1, 7, 30, 90];

const listJoin = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const usd = (n: number) => `USD ${n.toLocaleString("en-UG")}`;

const reminderText = () => {
  const before = REMINDER_DAYS.filter((d) => d > 0);
  return `${listJoin(before.map(String))} days before it ends, on the day itself, then every ${OVERDUE_EVERY_DAYS} days until it is renewed`;
};

const STEPS = [
  ["Sign in", "Use your Cavendish email, with Google or a code we email you."],
  [
    "Photograph your documents",
    `${DOCUMENT_TYPES.length} documents, ${DOCUMENT_TYPES.reduce((n, d) => n + d.pages, 0)} photos. Your phone shrinks each one before it is sent.`,
  ],
  ["The office checks them", "If a photo is unclear, you get an email saying which one to retake and why."],
  ["The office submits your file", "Your file goes to Immigration and your new end date is recorded in Visa Desk."],
] as const;

function SignInButton({ id, wide }: { id?: string; wide?: boolean }) {
  return (
    <Link
      id={id}
      href="/sign-in"
      className={`inline-flex h-12 items-center justify-center rounded-md bg-navy px-8 font-medium text-white transition-colors hover:bg-navy-hover ${wide ? "w-full sm:w-auto" : ""}`}
    >
      Sign in
    </Link>
  );
}

/** A notice section: heading in the left column, facts on the right, both starting on one top line. */
function NoticeSection({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-2 border-t border-line py-8 md:grid-cols-[13rem_1fr] md:gap-10 md:py-10">
      <h2 id={id} className="font-display text-xl leading-snug text-ink md:pt-4">
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** One ruled row of the notice: a short term and its plain-words fact. */
function Row({ term, children }: { term: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-line py-4 last:border-b-0 sm:grid-cols-[11rem_1fr] sm:gap-6">
      <dt className="font-medium text-ink-2">{term}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

function CostOfLateness() {
  return (
    <div className="border-t-2 border-navy pt-4">
      <p className="text-ink">
        Immigration charges <strong className="font-medium">{usd(PENALTY_USD_PER_DAY)} for every day late</strong>.
      </p>
      <table className="mt-3 w-full text-sm">
        <caption className="sr-only">What a late pass costs</caption>
        <thead>
          <tr className="text-left text-muted">
            <th scope="col" className="pb-2 font-normal">
              Days late
            </th>
            <th scope="col" className="pb-2 text-right font-normal">
              You owe
            </th>
          </tr>
        </thead>
        <tbody>
          {LEDGER_DAYS.map((d) => (
            <tr key={d} className="border-t border-line">
              <td className="py-2.5">{d === 1 ? "1 day" : `${d} days`}</td>
              <td className="py-2.5 text-right font-medium text-red">{usd(d * PENALTY_USD_PER_DAY)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-ink-2">Renew before the end date and you owe nothing extra.</p>
    </div>
  );
}

export function Landing() {
  const exempt = listJoin(Object.values(FEE_EXEMPT));
  const months = listJoin(PASS_MONTHS.map(String));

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
        <div className="grid gap-8 py-10 md:py-16 lg:grid-cols-[1fr_20rem] lg:items-end lg:gap-16">
          <section aria-labelledby="headline" className="max-w-3xl">
            <h1
              id="headline"
              className="font-display text-[2.5rem] leading-[1.08] tracking-[-0.02em] text-balance text-ink md:text-[3.5rem]"
            >
              Keep your student pass current.
            </h1>
            <p className="mt-4 font-medium text-ink">From the Office of the Dean of Students, Cavendish University Uganda.</p>
            <p className="mt-3 max-w-[56ch] text-lg leading-relaxed text-ink-2">
              Visa Desk reminds you before your pass ends and takes your document photos from your phone.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <SignInButton id="primary-sign-in" wide />
              <p className="text-sm text-muted">Use your Cavendish email. Students and staff sign in the same way.</p>
            </div>
          </section>
          <section aria-label="What a late pass costs">
            <CostOfLateness />
          </section>
        </div>

        <NoticeSection title="The rules" id="rules">
          <dl>
            <Row term="If your pass runs out">
              Immigration charges {usd(PENALTY_USD_PER_DAY)} for every day you stay without a valid pass. The first day late is the
              day after the end date.
            </Row>
            <Row term="Pass fee">
              {usd(FEE_USD)}, the same for {months} months, paid in Uganda shillings when you apply.
            </Row>
            <Row term="No fee">Students from {exempt}.</Row>
            <Row term="Reminders">By email {reminderText()}.</Row>
          </dl>
        </NoticeSection>

        <NoticeSection title="What you do" id="steps">
          <ol>
            {STEPS.map(([title, body], i) => (
              <li key={title} className="grid gap-1 border-b border-line py-4 last:border-b-0 sm:grid-cols-[11rem_1fr] sm:gap-6">
                <p className="font-medium text-ink-2">
                  <span className="tabular-nums">{i + 1}.</span> {title}
                </p>
                <p className="text-ink">{body}</p>
              </li>
            ))}
          </ol>
        </NoticeSection>

        <NoticeSection title="What to get ready" id="documents">
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {DOCUMENT_TYPES.map((d) => (
              <li key={d.code} className="flex items-baseline justify-between gap-4 border-b border-line py-4">
                <span className="text-ink">
                  {d.label}
                  {d.appliesTo === "continuing" && <span className="text-muted"> (continuing students)</span>}
                </span>
                <span className="shrink-0 text-sm text-muted">{d.pages === 1 ? "1 photo" : `${d.pages} photos`}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 max-w-[60ch] text-ink-2">
            Take each photo on a flat surface in daylight, with all four corners showing. Originals only, no photocopies.
          </p>
        </NoticeSection>

        <NoticeSection title="For staff" id="staff">
          <p className="max-w-[60ch] text-ink-2 md:pt-4">
            Officers, the Dean and auditors use the same sign-in. Your account opens the staff workspace. The system admin adds
            staff accounts and sets each person&apos;s role.
          </p>
        </NoticeSection>

        <section aria-label="Issued by" className="grid border-t border-line py-10 md:grid-cols-[13rem_1fr] md:gap-10">
          <div className="md:col-start-2">
            <p className="text-ink-2">Issued by</p>
            <p className="mt-1 font-medium text-ink">Office of the Dean of Students, Cavendish University Uganda</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-10 sm:px-5 md:flex-row md:items-center md:justify-between md:px-10">
          <p className="text-ink-2">
            Questions? Email{" "}
            <a href={`mailto:${OFFICE_EMAIL}`} className="font-medium text-navy underline underline-offset-4">
              {OFFICE_EMAIL}
            </a>{" "}
            or visit the Dean of Students office.
          </p>
          <SignInButton wide />
        </div>
      </footer>
    </div>
  );
}
