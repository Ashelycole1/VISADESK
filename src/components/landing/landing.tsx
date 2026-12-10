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
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const reminderText = () => {
  const before = REMINDER_DAYS.filter((d) => d > 0);
  return `${listJoin(before.map(String))} days before it ends, on the day itself, then every ${OVERDUE_EVERY_DAYS} days until it is renewed`;
};

function SignInButton({ id }: { id?: string }) {
  return (
    <Link
      id={id}
      href="/sign-in"
      className="inline-flex h-12 items-center justify-center rounded-md bg-navy px-7 font-medium text-white transition-colors hover:bg-navy-hover"
    >
      Sign in
    </Link>
  );
}

function CostTable() {
  return (
    <table className="w-full text-sm">
      <caption className="pb-3 text-left font-display text-base text-ink">
        What a late pass costs
      </caption>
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
          <tr key={d} className="border-t border-line-2/70">
            <td className="py-2.5">{d === 1 ? "1 day" : `${d} days`}</td>
            <td className="py-2.5 text-right font-medium text-red">
              USD {(d * PENALTY_USD_PER_DAY).toLocaleString("en-UG")}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function NoticeSection({
  title,
  id,
  children,
}: {
  title: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-4 border-t border-line py-10 md:grid-cols-[13rem_1fr] md:gap-10 md:py-12"
    >
      <h2 id={id} className="font-display text-xl leading-snug text-ink">
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Rule({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-line py-4 last:border-b-0 sm:grid-cols-[11rem_1fr] sm:gap-6">
      <dt className="font-medium text-ink-2">{term}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

export function Landing() {
  const exempt = listJoin(Object.values(FEE_EXEMPT));
  const months = listJoin(PASS_MONTHS.map(String));
  const photos = DOCUMENT_TYPES.reduce((n, d) => n + d.pages, 0);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-navy text-white">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-5 md:px-10">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-sm"
            aria-label="Visa Desk, Cavendish University Uganda"
          >
            <Image
              src="/brand/cuu-logo.svg"
              alt=""
              width={150}
              height={54}
              priority
              className="h-11 w-auto"
            />
            <span className="hidden border-l border-white/25 pl-3 font-display text-lg sm:inline">
              Visa Desk
            </span>
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex h-11 items-center rounded-md border border-white/40 px-5 text-sm font-medium transition-colors hover:bg-white hover:text-navy"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 md:px-10">
        <div className="grid items-center gap-10 py-12 md:py-20 lg:grid-cols-[1fr_20rem] lg:gap-16">
          <section aria-labelledby="headline" className="max-w-3xl">
            <h1
              id="headline"
              className="font-display text-[2.5rem] leading-[1.08] tracking-[-0.02em] text-balance text-ink md:text-[3.5rem]"
            >
              Keep your student pass current.
            </h1>
            <p className="mt-5 max-w-[60ch] text-lg leading-relaxed text-ink-2">
              A notice from the Office of the Dean of Students, Cavendish
              University Uganda. Your pass has to be renewed before it ends.
              Visa Desk reminds you in time, takes your document photos from
              your phone, and lets the office submit your renewal to
              Immigration.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <SignInButton id="primary-sign-in" />
              <p className="text-sm text-muted">
                Use your Cavendish email. Students and staff sign in the same
                way.
              </p>
            </div>
          </section>
          <aside
            aria-label="What a late pass costs"
            className="rounded-lg border border-line bg-navy-50 p-6"
          >
            <CostTable />
            <p className="mt-4 text-sm text-ink-2">
              Renew before the end date and you owe nothing extra.
            </p>
          </aside>
        </div>

        <NoticeSection title="The rules" id="rules">
          <dl>
            <Rule term="If your pass runs out">
              <p>
                Immigration charges{" "}
                <strong className="font-medium">
                  USD {PENALTY_USD_PER_DAY} for every day
                </strong>{" "}
                you stay without a valid pass. The first day late is the day
                after the end date.
              </p>
            </Rule>
            <Rule term="Pass fee">
              USD {FEE_USD}, the same for {months} months, paid in Uganda
              shillings when you apply.
            </Rule>
            <Rule term="No fee">Students from {exempt}.</Rule>
            <Rule term="Reminders">By email {reminderText()}.</Rule>
          </dl>
        </NoticeSection>

        <NoticeSection title="What you do" id="steps">
          <ol className="grid gap-6 sm:grid-cols-2">
            {[
              [
                "Sign in",
                "Use your Cavendish email, with Google or a code we email you.",
              ],
              [
                "Photograph your documents",
                `${DOCUMENT_TYPES.length} documents, ${photos} photos. Your phone shrinks each one before it is sent.`,
              ],
              [
                "The office checks them",
                "If a photo is unclear, you get an email saying which one to retake and why.",
              ],
              [
                "The office submits your file",
                "Your file goes to Immigration and your new end date is recorded in Visa Desk.",
              ],
            ].map(([title, body], i) => (
              <li key={title} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-50 font-display text-navy tabular-nums"
                >
                  {i + 1}
                </span>
                <div>
                  <p className="font-medium text-ink">{title}</p>
                  <p className="mt-1 text-ink-2">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </NoticeSection>

        <NoticeSection title="What to get ready" id="documents">
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {DOCUMENT_TYPES.map((d) => (
              <li
                key={d.code}
                className="flex items-baseline justify-between gap-4 border-b border-line py-3"
              >
                <span className="text-ink">
                  {d.label}
                  {d.appliesTo === "continuing" && (
                    <span className="text-muted"> (continuing students)</span>
                  )}
                </span>
                <span className="shrink-0 text-sm text-muted">
                  {d.pages === 1 ? "1 photo" : `${d.pages} photos`}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5 max-w-[60ch] text-ink-2">
            Take each photo on a flat surface in daylight, with all four corners
            showing. Originals only, no photocopies.
          </p>
        </NoticeSection>

        <NoticeSection title="For staff" id="staff">
          <p className="max-w-[60ch] text-ink-2">
            Officers, the Dean and auditors use the same sign-in. Your account
            opens the staff workspace. The system admin adds staff accounts and
            sets each person&apos;s role.
          </p>
        </NoticeSection>
      </main>

      <footer className="border-t border-line bg-navy-50">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-10">
          <p className="text-ink-2">
            Questions? Email{" "}
            <a
              href={`mailto:${OFFICE_EMAIL}`}
              className="font-medium text-navy underline underline-offset-4"
            >
              {OFFICE_EMAIL}
            </a>{" "}
            or visit the Dean of Students office.
          </p>
          <SignInButton />
        </div>
      </footer>
    </div>
  );
}
