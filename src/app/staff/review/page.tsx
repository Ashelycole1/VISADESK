import { Suspense } from "react";
import { waitingFor } from "@/domain/documents/review";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { listNotes, reviewDetail, reviewQueue } from "@/server/documents/review";
import { bucket } from "@/server/documents/storage";
import { documentUrl } from "@/server/documents/uploads";
import { ReviewDesk } from "./review-desk";

export const metadata = { title: "Review photos" };

async function Review({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const user = await requireRole("officer", "admin", "auditor");
  const queue = await reviewQueue(exec);
  const now = new Date();

  if (!queue.length) return <ReviewDesk desk={null} />;

  const { id } = await searchParams;
  const index = Math.max(0, queue.findIndex((q) => q.id === id));
  // A photo opened from a link may already be decided: show it, but the queue continues from the start.
  const detail = (id && (await reviewDetail(id, exec))) || (await reviewDetail(queue[index].id, exec));
  if (!detail) return null;
  const at = queue.findIndex((q) => q.id === detail.id);
  const deps = { exec, storage: bucket };
  const [url, previousUrl, notes] = await Promise.all([
    documentUrl(user, detail.id, deps),
    detail.previousId ? documentUrl(user, detail.previousId, deps) : null,
    listNotes(detail.studentId, exec),
  ]);
  const others = queue.filter((q) => q.studentId === detail.studentId && q.id !== detail.id).length;

  return (
    <ReviewDesk
      desk={{
        item: { ...detail, waiting: waitingFor(detail.uploadedAt, now) },
        url: url ?? "",
        previousUrl: previousUrl,
        notes: notes,
        position: at >= 0 ? at + 1 : null,
        total: queue.length,
        prevId: at > 0 ? queue[at - 1].id : null,
        nextId: queue[at + 1]?.id ?? (at === -1 ? queue[0].id : null),
        firstId: queue[0].id,
        othersForStudent: others,
        canDecide: user.role !== "auditor",
      }}
    />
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
