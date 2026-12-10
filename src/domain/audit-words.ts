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
    case "test.live":
      return "Automated system check";
    default:
      return e.action;
  }
}
