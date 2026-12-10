import Link from "next/link";
import { Camera, FileImage } from "lucide-react";
import { StudentScreen } from "@/components/shell/StudentScreen";
import { DOCUMENT_TYPES } from "@/domain/policy";
import { exec } from "@/server/db-exec";
import { getProfile } from "@/server/student/profile";

export const metadata = { title: "Documents" };

export default function Page() {
  return (
    <StudentScreen
      title="Your documents"
      render={async (user) => {
        const profile = await getProfile(user.id, exec);
        if (!profile) {
          return (
            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="font-display text-lg text-ink">Fill in your profile first</h2>
              <p className="mt-1.5 text-ink-2">
                Your document list depends on whether you are a new or continuing student, so the office needs your profile first.
              </p>
              <Link href="/student/profile" className="mt-4 flex h-12 items-center justify-center rounded-xl bg-navy font-medium text-white hover:bg-navy-hover">
                Fill in my profile
              </Link>
            </section>
          );
        }
        const docs = DOCUMENT_TYPES.filter((d) => d.appliesTo === "all" || profile.isContinuing);
        const photos = docs.reduce((n, d) => n + d.pages, 0);
        return (
          <>
            <section aria-labelledby="docs-h" className="rounded-2xl border border-line bg-white">
              <div className="border-b border-line px-5 py-4">
                <h2 id="docs-h" className="font-display text-lg text-ink">
                  What to get ready
                </h2>
                <p className="mt-0.5 text-sm text-muted">
                  {docs.length} documents, {photos} photos{profile.isContinuing ? ", including exam results for continuing students" : ""}.
                </p>
              </div>
              <ul>
                {docs.map((d) => (
                  <li key={d.code} className="flex items-start gap-3.5 border-b border-line px-5 py-4 last:border-b-0">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50">
                      <FileImage aria-hidden="true" className="size-5 text-navy" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink">{d.label}</p>
                      <p className="text-sm text-ink-2">{d.hint}</p>
                    </div>
                    <span className="tag tag-grey mt-0.5 shrink-0">{d.pages === 1 ? "1 photo" : `${d.pages} photos`}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="upload-h" className="rounded-2xl border border-line bg-white p-5">
              <div className="flex gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50">
                  <Camera aria-hidden="true" className="size-5 text-navy" strokeWidth={1.75} />
                </span>
                <div>
                  <h2 id="upload-h" className="font-medium text-ink">
                    Sending photos opens soon
                  </h2>
                  <p className="mt-1 text-sm text-ink-2">
                    You will photograph each document here with your phone. Get the originals together now: lay each one flat in
                    daylight, with all four corners showing.
                  </p>
                </div>
              </div>
            </section>
          </>
        );
      }}
    />
  );
}
