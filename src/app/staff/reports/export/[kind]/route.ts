import { notFound } from "next/navigation";
import { kampalaToday } from "@/domain/status/rules";
import { audit } from "@/server/audit/audit";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { EXPORTS, exportStudents, toCsv, type ExportKind } from "@/server/reports/reports";

/** CSV download of a student list. Every download is written to the audit log. */
export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const user = await requireRole("officer", "admin", "auditor");
  const kind = (await params).kind;
  if (!(kind in EXPORTS)) notFound();
  const rows = await exportStudents(exec, kind as ExportKind);
  await audit({ actorId: user.id, action: "report.export", entity: "students", meta: { name: EXPORTS[kind as ExportKind], rows: rows.length } }, exec);
  return new Response("﻿" + toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="visa-desk-${kind}-${kampalaToday()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
