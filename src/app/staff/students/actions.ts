"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireRole } from "@/server/auth/session";
import { closeCase, openCase, renewCase, submitCase } from "@/server/cases/cases";
import { exec } from "@/server/db-exec";
import { sendDueEmails } from "@/server/mail/send";
import { recordPass, verifyPass, type FeeStatus } from "@/server/passes/passes";
import { listStudents, sendReminders } from "@/server/students/workspace";

type Result = { ok: true } | { ok: false; error: string };

const staff = () => requireRole("officer", "admin");
const sendSoon = () => after(() => sendDueEmails().catch(() => undefined));
function done<T extends { ok: boolean }>(r: T, studentId?: string): T {
  if (r.ok) {
    revalidatePath("/staff", "layout");
    if (studentId) revalidatePath(`/staff/students/${studentId}`);
  }
  return r;
}

export async function sendRemindersAction(ids: string[]) {
  const r = await sendReminders(await staff(), ids, exec);
  if (r.ok) sendSoon();
  return done(r);
}

export async function verifyPassAction(studentId: string, passId: string): Promise<Result> {
  return done(await verifyPass(await staff(), passId, exec), studentId);
}

export async function recordPassAction(studentId: string, form: { expiry: string; issue: string; durationMonths: string; feeStatus: string }): Promise<Result> {
  return done(
    await recordPass(
      await staff(),
      studentId,
      { expiry: form.expiry, issue: form.issue || null, durationMonths: form.durationMonths ? Number(form.durationMonths) : null, feeStatus: form.feeStatus as FeeStatus },
      exec,
    ),
    studentId,
  );
}

export async function openCaseAction(studentId: string): Promise<Result> {
  return done(await openCase(await staff(), studentId, exec), studentId);
}

export async function submitCaseAction(studentId: string, caseId: string, submittedOn: string): Promise<Result> {
  const r = await submitCase(await staff(), caseId, submittedOn, exec);
  if (r.ok) sendSoon();
  return done(r, studentId);
}

export async function renewCaseAction(studentId: string, caseId: string, form: { expiry: string; durationMonths: string; feeStatus: string }): Promise<Result> {
  const r = await renewCase(await staff(), caseId, { newExpiry: form.expiry, durationMonths: Number(form.durationMonths), feeStatus: form.feeStatus as FeeStatus }, exec);
  if (r.ok) sendSoon();
  return done(r, studentId);
}

export async function closeCaseAction(studentId: string, caseId: string, reason: string): Promise<Result> {
  return done(await closeCase(await staff(), caseId, reason, exec), studentId);
}

/** Ctrl+K: the first few students matching what was typed. */
export async function findStudentsAction(q: string) {
  await requireRole("officer", "admin", "auditor");
  if (q.trim().length < 2) return [];
  const { rows } = await listStudents(exec, { q, sort: "name", pageSize: 8 });
  return rows.map((r) => ({ id: r.id, name: r.name, number: r.number, country: r.country }));
}
