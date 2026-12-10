"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { addNote, approveAll, decide, undoDecision } from "@/server/documents/review";
import { sendDueEmails } from "@/server/mail/send";

type Result = { ok: true } | { ok: false; error: string };

/** After the undo window has passed, send the decision email (queued with a 10 s delay). */
function sendAfterUndoWindow() {
  after(async () => {
    await new Promise((r) => setTimeout(r, 11_000));
    await sendDueEmails().catch(() => undefined); // the daily cron retries anything left
  });
}

export async function decideAction(id: string, input: { decision: "approve" } | { decision: "reject"; reasons: string[]; note?: string }): Promise<Result> {
  const user = await requireRole("officer", "admin");
  const r = await decide(user, id, input, exec);
  if (r.ok) {
    sendAfterUndoWindow();
    revalidatePath("/staff", "layout");
  }
  return r;
}

export async function undoAction(id: string): Promise<Result> {
  const user = await requireRole("officer", "admin");
  const r = await undoDecision(user, id, exec);
  if (r.ok) revalidatePath("/staff", "layout");
  return r;
}

export async function approveAllAction(studentId: string): Promise<{ ok: true; approved: number } | { ok: false; error: string }> {
  const user = await requireRole("officer", "admin");
  const r = await approveAll(user, studentId, exec);
  if (r.ok && r.approved) {
    sendAfterUndoWindow();
    revalidatePath("/staff", "layout");
  }
  return r;
}

export async function addNoteAction(studentId: string, body: string): Promise<Result> {
  const user = await requireRole("officer", "admin");
  const r = await addNote(user, studentId, body, exec);
  if (r.ok) revalidatePath("/staff/review");
  return r;
}
