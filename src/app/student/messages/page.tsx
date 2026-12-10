import { MessageSquare } from "lucide-react";
import { StudentScreen } from "@/components/shell/StudentScreen";

export const metadata = { title: "Messages" };

export default function Page() {
  return (
    <StudentScreen
      title="Messages"
      render={(user) => (
        <section aria-label="Messages" className="rounded-2xl border border-line bg-white px-6 py-10 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-navy-50">
            <MessageSquare aria-hidden="true" className="size-6 text-navy" strokeWidth={1.75} />
          </span>
          <h2 className="mt-4 font-display text-lg text-ink">No messages yet</h2>
          <p className="mx-auto mt-1.5 max-w-[38ch] text-ink-2">
            When the office checks your documents or updates your pass, their notes appear here. You also get each one by email at{" "}
            <span className="font-medium break-all text-ink">{user.email}</span>.
          </p>
        </section>
      )}
    />
  );
}
