import Link from "next/link";
import { StudentScreen } from "@/components/shell/StudentScreen";
import { checklist, progress, requiredSlots, slotName, type ChecklistItem } from "@/domain/documents/checklist";
import { rejectionText } from "@/domain/documents/review";
import { exec } from "@/server/db-exec";
import { listDocuments } from "@/server/documents/uploads";
import { getProfile } from "@/server/student/profile";
import { CaptureSheet } from "./capture-sheet";

export const metadata = { title: "Documents" };

export default function Page() {
  return (
    <StudentScreen
      title="Your documents"
      render={async (user) => {
        const profile = await getProfile(user.id, exec);
        if (!profile) {
          return (
            <section className="rounded-2xl border border-line bg-white p-5 lg:max-w-2xl lg:p-8">
              <h2 className="font-display text-lg text-ink">Fill in your profile first</h2>
              <p className="mt-1.5 text-ink-2">
                Your document list depends on whether you are a new or continuing student, so the office needs your profile first.
              </p>
              <Link href="/student/profile" className="mt-4 flex h-12 items-center justify-center rounded-xl bg-navy font-medium text-white hover:bg-navy-hover lg:mt-6 lg:inline-flex lg:px-8">
                Fill in my profile
              </Link>
            </section>
          );
        }
        const items = checklist(requiredSlots(profile.isContinuing), await listDocuments(profile.id, exec));
        const p = progress(items);
        // Only the next photo to send gets the solid button; retakes always do.
        const next = items.find((i) => i.state === "missing");
        return (
          <section aria-labelledby="docs-h" className="rounded-2xl border border-line bg-white lg:grid lg:grid-cols-[18rem_minmax(0,1fr)]">
            <div className="border-b border-line px-5 py-4 lg:border-r lg:border-b-0 lg:p-7">
              <div className="lg:sticky lg:top-8">
              <h2 id="docs-h" className="font-display text-lg text-ink">
                Your photos
              </h2>
              <p className="mt-0.5 text-sm text-muted">{summaryLine(p)}</p>
              <div
                role="progressbar"
                aria-label="Photos sent"
                aria-valuemin={0}
                aria-valuemax={p.total}
                aria-valuenow={p.sent}
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-navy-50"
              >
                <div className="h-full rounded-full bg-navy" style={{ width: `${(p.sent / p.total) * 100}%` }} />
              </div>
              <p className="mt-6 hidden text-sm leading-6 text-ink-2 lg:block">
                Lay each original flat on a dark surface in daylight, with all four corners in the picture and no flash glare. Photocopies
                are not accepted.
              </p>
              </div>
            </div>
            <ul>
              {items.map((item) => (
                <li key={`${item.docType}-${item.page}`} className="flex items-start gap-3.5 border-b border-line px-5 py-4 last:border-b-0 lg:items-center lg:gap-6 lg:px-7 lg:py-5">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{slotName(item)}</p>
                    <Detail item={item} />
                  </div>
                  <Right item={item} quiet={item.state === "missing" && item !== next} />
                </li>
              ))}
            </ul>
          </section>
        );
      }}
    />
  );
}

function summaryLine(p: ReturnType<typeof progress>): string {
  if (p.approved === p.total) return `All ${p.total} photos approved. Nothing more to send.`;
  const parts = [`${p.sent} of ${p.total} photos sent`];
  if (p.approved) parts.push(`${p.approved} approved`);
  if (p.retake) parts.push(`${p.retake} to retake`);
  return `${parts.join(", ")}.`;
}

function Detail({ item }: { item: ChecklistItem }) {
  switch (item.state) {
    case "missing":
      return <p className="text-sm text-ink-2">{item.hint}</p>;
    case "uploaded":
      return (
        <>
          <p className="text-sm text-ink-2">The office is checking it.</p>
          <CaptureSheet slot={item} action="replace" />
        </>
      );
    case "approved":
      return <p className="text-sm text-ink-2">Approved by the office.</p>;
    case "rejected": {
      const why = rejectionText(item.latest?.rejectReasons ?? [], item.latest?.rejectNote ?? null);
      return <p className="text-sm text-red">{why ? `Retake: ${why}` : "Retake this photo."}</p>;
    }
  }
}

function Right({ item, quiet }: { item: ChecklistItem; quiet: boolean }) {
  switch (item.state) {
    case "missing":
      return <CaptureSheet slot={item} action="add" quiet={quiet} />;
    case "rejected":
      return <CaptureSheet slot={item} action="retake" />;
    case "uploaded":
      return <span className="tag tag-blue mt-0.5 shrink-0">Checking</span>;
    case "approved":
      return <span className="tag tag-green mt-0.5 shrink-0">Done</span>;
  }
}
