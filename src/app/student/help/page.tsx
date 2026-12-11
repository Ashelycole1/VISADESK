import { ChevronDown, Mail, MapPin } from "lucide-react";
import { StudentScreen } from "@/components/shell/StudentScreen";
import { DOCUMENT_TYPES, FEE_EXEMPT, FEE_USD, OVERDUE_EVERY_DAYS, PASS_MONTHS, PENALTY_USD_PER_DAY, REMINDER_DAYS } from "@/domain/policy";

export const metadata = { title: "Get help" };

const OFFICE_EMAIL = "dos@cavendish.ac.ug";
const list = (items: readonly (string | number)[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const QUESTIONS: { q: string; a: React.ReactNode }[] = [
  {
    q: "What happens if my pass runs out?",
    a: (
      <>
        Immigration charges USD {PENALTY_USD_PER_DAY} for every day you stay without a valid pass, starting the day after the end
        date. Thirty days late costs USD {(30 * PENALTY_USD_PER_DAY).toLocaleString("en-UG")}. Renew before the end date and you
        owe nothing extra.
      </>
    ),
  },
  {
    q: "How much does a renewal cost?",
    a: (
      <>
        USD {FEE_USD} for {list(PASS_MONTHS)} months alike, paid in Uganda shillings when you apply. Students from{" "}
        {list(Object.values(FEE_EXEMPT))} pay no fee.
      </>
    ),
  },
  {
    q: "When will I be reminded?",
    a: (
      <>
        By email {list(REMINDER_DAYS.filter((d) => d > 0))} days before your pass ends, on the day itself, and then every{" "}
        {OVERDUE_EVERY_DAYS} days until it is renewed. Start your renewal at the first reminder: Immigration can take several weeks.
      </>
    ),
  },
  {
    q: "Which documents do I need?",
    a: (
      <>
        {list(DOCUMENT_TYPES.filter((d) => d.appliesTo === "all").map((d) => d.label.toLowerCase()))}. Continuing students also need
        their exam results. Your Documents tab lists exactly what applies to you.
      </>
    ),
  },
  {
    q: "How do I take a good photo of a document?",
    a: "Lay the original flat on a dark surface in daylight, with all four corners in the picture and no flash glare. Photocopies are not accepted. Your phone checks each photo for blur and darkness before it is sent.",
  },
  {
    q: "Why does my profile say “waiting for the office to confirm”?",
    a: "The office checks your student number against the Registrar's list. You can keep using Visa Desk and get your documents ready in the meantime. If it is taking long, email the office with your student number.",
  },
  {
    q: "My passport is about to expire. What should I do?",
    a: "Immigration expects at least six months left on your passport after your pass ends. Renew your passport with your embassy first, then update your profile with the new passport number and expiry date.",
  },
  {
    q: "I am a Ugandan citizen. Do I need this?",
    a: "No. Visa Desk is for international students who need a student pass. If you hold two nationalities, use the passport you entered Uganda on.",
  },
];

export default function Page() {
  return (
    <StudentScreen
      title="Get help"
      render={() => (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
          <section aria-label="Common questions" className="overflow-hidden rounded-2xl border border-line bg-white">
            {QUESTIONS.map(({ q, a }) => (
              <details key={q} className="group border-b border-line last:border-b-0">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-medium text-ink lg:min-h-16 lg:px-7 lg:hover:bg-navy-50 [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" strokeWidth={1.75} />
                </summary>
                <p className="px-5 pb-4 text-ink-2 lg:max-w-[68ch] lg:px-7 lg:pb-6">{a}</p>
              </details>
            ))}
          </section>

          <section aria-labelledby="contact-h" className="rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-8 lg:p-6">
            <h2 id="contact-h" className="font-display text-lg text-ink">
              Still stuck?
            </h2>
            <p className="mt-1 text-ink-2">Write to the Office of the Dean of Students with your student number and question.</p>
            <a
              href={`mailto:${OFFICE_EMAIL}?subject=Visa%20Desk%20question`}
              className="mt-4 flex h-12 items-center justify-center gap-2 rounded-xl bg-navy font-medium text-white hover:bg-navy-hover"
            >
              <Mail aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
              Email {OFFICE_EMAIL}
            </a>
            <p className="mt-4 flex gap-2 text-sm text-ink-2">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.75} />
              Or visit the Dean of Students office on campus during working hours.
            </p>
          </section>
        </div>
      )}
    />
  );
}
