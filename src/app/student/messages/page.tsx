import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { StudentScreen } from "@/components/shell/StudentScreen";
import { exec } from "@/server/db-exec";
import { studentMessages, type StudentMessage } from "@/server/student/messages";

export const metadata = { title: "Messages" };

const TONE: Record<StudentMessage["tone"], string> = {
  action: "border-red bg-red-bg text-red",
  good: "border-green bg-green-bg text-green",
  info: "border-navy bg-navy-50 text-navy",
  warn: "border-amber-dot bg-amber-bg text-amber",
};
const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" }).format(new Date(iso));

export default function Page() {
  return (
    <StudentScreen
      title="Messages"
      render={async (user) => {
        const messages = await studentMessages(user.email, exec);
        if (!messages.length) {
          return (
            <section aria-label="Messages" className="rounded-2xl border border-line bg-white px-6 py-10 text-center lg:py-16">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-navy-50">
                <MessageSquare aria-hidden="true" className="size-6 text-navy" strokeWidth={1.75} />
              </span>
              <h2 className="mt-4 font-display text-lg text-ink">No messages yet</h2>
              <p className="mx-auto mt-1.5 max-w-[38ch] text-ink-2">
                When the office checks your documents or updates your pass, their messages appear here. You also get each one by email at
                <span className="mt-1 block font-medium [overflow-wrap:anywhere] text-ink">{user.email}</span>
              </p>
            </section>
          );
        }
        return (
          <>
            <p className="px-1 pt-1 text-sm text-ink-2 lg:px-0 lg:pt-0">
              Everything the office sent you. Each one also went to <span className="break-all">{user.email}</span>.
            </p>
            <ol aria-label="Messages" className="grid gap-3 pb-6 lg:-mt-2 lg:gap-4">
              {messages.map((m) => (
                <li key={m.id} className="rounded-2xl border border-line bg-white p-4 lg:p-6">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="font-medium text-ink">{m.title}</h2>
                    <time dateTime={m.at} className="shrink-0 text-xs text-muted">
                      {when(m.at)}
                    </time>
                  </div>
                  <div className={`mt-2.5 rounded-lg border-l-4 px-3 py-2 ${TONE[m.tone]}`}>
                    <p className="text-xs text-muted">{m.label}</p>
                    <p className="font-medium">{m.value}</p>
                    {m.detail && <p className="mt-0.5 text-sm text-ink">{m.detail}</p>}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-xs text-muted">{m.delivered ? "Emailed to you" : "Being emailed now"}</span>
                    {m.href && (
                      <Link href={m.href} className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-navy underline-offset-4 hover:underline">
                        {m.tone === "action" ? "Fix it now" : "Open"}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </>
        );
      }}
    />
  );
}
