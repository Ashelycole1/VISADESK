import Link from "next/link";
import { Suspense } from "react";
import { waitingFor } from "@/domain/documents/review";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { listNotes, recentlyReviewed, reviewDetail, reviewQueue, type ReviewedItem } from "@/server/documents/review";
import { bucket } from "@/server/documents/storage";
import { documentUrl } from "@/server/documents/uploads";
import { ReviewDesk } from "./review-desk";

export const metadata = { title: "Review photos" };

async function Review({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const user = await requireRole("officer", "admin", "auditor");
  const [queue, reviewed] = await Promise.all([reviewQueue(exec), recentlyReviewed(exec)]);
  const now = new Date();
  const { id } = await searchParams;

  // A photo opened from a link may already be decided: show it (staff can look back at any photo),
  // but the queue continues from the start.
  const detail = (id && (await reviewDetail(id, exec))) || (queue.length ? await reviewDetail(queue[0].id, exec) : null);
  if (!detail)
    return (
      <>
        <ReviewDesk desk={null} />
        <Reviewed items={reviewed} />
      </>
    );
  const at = queue.findIndex((q) => q.id === detail.id);
  const deps = { exec, storage: bucket };
  const [url, previousUrl, notes] = await Promise.all([
    documentUrl(user, detail.id, deps),
    detail.previousId ? documentUrl(user, detail.previousId, deps) : null,
    listNotes(detail.studentId, exec),
  ]);
  const others = queue.filter((q) => q.studentId === detail.studentId && q.id !== detail.id).length;

  return (
    <>
    <ReviewDesk
      desk={{
        item: { ...detail, waiting: waitingFor(detail.uploadedAt, now) },
        url: url ?? "",
        previousUrl: previousUrl,
        notes: notes,
        position: at >= 0 ? at + 1 : null,
        total: queue.length,
        prevId: at > 0 ? queue[at - 1].id : null,
        nextId: queue[at + 1]?.id ?? (at === -1 ? (queue[0]?.id ?? null) : null),
        firstId: queue[0]?.id ?? null,
        othersForStudent: others,
        canDecide: user.role !== "auditor",
      }}
    />
    <Reviewed items={reviewed} current={detail.id} />
    </>
  );
}

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });

/** Decided photos stay one click away, so staff can look at them again later. */
function Reviewed({ items, current }: { items: ReviewedItem[]; current?: string }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="reviewed-h" className="mt-10 max-w-4xl">
      <h2 id="reviewed-h" className="font-display text-lg text-ink">
        Reviewed recently
      </h2>
      <p className="text-sm text-muted">The last {items.length} decisions. Open one to look at the photo again. Each student&apos;s page lists all of theirs.</p>
      <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
        {items.map((r) => (
          <li key={r.id}>
            <Link
              href={`/staff/review?id=${r.id}`}
              aria-current={r.id === current ? "page" : undefined}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-navy-50 aria-[current=page]:bg-navy-50"
            >
              <span className="min-w-0">
                <span className="block font-medium text-ink">
                  {r.name}
                  {!r.isLatest && <span className="font-normal text-muted"> (replaced since)</span>}
                </span>
                <span className="block text-ink-2">
                  {r.studentName}, {r.studentNumber}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="text-muted">
                  {r.reviewedBy ?? "Staff"}, {when.format(new Date(r.reviewedAt))}
                </span>
                <span className={`tag ${r.decision === "approved" ? "tag-green" : "tag-red"}`}>{r.decision === "approved" ? "Approved" : "Sent back"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  return (
    <>
      <h1 className="font-display text-[26px] leading-8 text-ink">Review photos</h1>
      <Suspense fallback={<p className="mt-2 text-ink-2">Loading the queue</p>}>
        <Review searchParams={searchParams} />
      </Suspense>
    </>
  );
}
