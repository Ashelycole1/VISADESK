import { REJECT_REASONS } from "@/domain/documents/review";

/** Audit entries in plain words for the audit log page. Unknown actions show their code. */
export function describeAudit(e: { action: string; meta: Record<string, unknown> | null }): string {
  const m = e.meta ?? {};
  switch (e.action) {
    case "auth.signin":
      return "Signed in";
    case "auth.refused":
      return `Sign-in refused for ${m.email}: ${m.reason === "inactive" ? "account switched off" : "personal email"}`;
    case "staff.create":
      return `Added a staff account as ${m.role}`;
    case "staff.role":
      return `Changed a role from ${m.from} to ${m.to}`;
    case "staff.active":
      return `Switched an account ${m.to ? "on" : "off"}`;
    case "student.verify":
      return "Confirmed a student";
    case "student.profile":
      return "Saved their student profile";
    case "student.account_delete":
      return `Deleted their own account${m.photos ? ` and ${m.photos} ${m.photos === 1 ? "photo" : "photos"}` : ""}`;
    case "test.live":
      return "Automated system check";
    case "document.upload":
      return `Sent a document photo (version ${m.version})`;
    case "document.view":
      return "Opened a document photo";
    case "document.approve":
      return "Approved a document photo";
    case "document.reject": {
      const codes = Array.isArray(m.reasons) ? (m.reasons as string[]) : [];
      const labels = codes.map((c) => REJECT_REASONS.find((r) => r.code === c)?.label ?? c);
      return `Rejected a document photo${labels.length ? `: ${labels.join(", ")}` : ""}`;
    }
    case "document.undo":
      return "Undid a photo decision";
    case "document.approve_all":
      return `Approved ${m.count} waiting photos for a student`;
    case "note.add":
      return "Added an office note";
    case "pass.student_entry":
      return "Entered their pass end date";
    case "pass.verify":
      return "Verified a pass end date";
    case "pass.record":
      return "Recorded a pass";
    case "case.open":
      return "Opened a renewal";
    case "case.submit":
      return "Recorded a renewal as submitted to immigration";
    case "case.renew":
      return "Recorded a pass as renewed";
    case "case.close":
      return `Closed a renewal: ${m.reason}`;
    case "reminder.send":
      return `Sent reminders to ${m.count} students`;
    case "report.export":
      return `Downloaded ${m.name} (${m.rows} rows)`;
    case "settings.change":
      return `Changed ${m.key} from ${m.from} to ${m.to}`;
    default:
      return e.action;
  }
}
