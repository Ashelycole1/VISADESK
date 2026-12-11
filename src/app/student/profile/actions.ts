"use server";
import { redirect } from "next/navigation";
import { kampalaToday } from "@/domain/status/rules";
import { validateProfile, type ProfileField, type ProfileInput } from "@/domain/student/profile";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { bucket } from "@/server/documents/storage";
import { deleteStudentAccount } from "@/server/student/account";
import { saveProfile } from "@/server/student/profile";

export type ProfileFormState = { errors: Partial<Record<ProfileField, string>>; values: ProfileInput } | null;

const FIELDS: ProfileField[] = [
  "fullName",
  "studentNumber",
  "faculty",
  "programme",
  "yearOfStudy",
  "intake",
  "isContinuing",
  "phone",
  "nationalityCode",
  "passportNumber",
  "passportExpiry",
  "consent",
];

export async function saveProfileAction(_prev: ProfileFormState, form: FormData): Promise<ProfileFormState> {
  const user = await requireRole("student");
  const values: ProfileInput = Object.fromEntries(FIELDS.map((f) => [f, form.get(f)?.toString()]));
  const checked = validateProfile(values, kampalaToday());
  if (!checked.ok) return { errors: checked.errors, values };
  const saved = await saveProfile(user, checked.value, exec);
  if (!saved.ok) return { errors: saved.errors, values };
  redirect("/student");
}

/** Deletes the signed-in student's account and everything the office holds about them, then signs them out. */
export async function deleteAccountAction(): Promise<{ ok: false; error: string }> {
  const user = await requireRole("student");
  const r = await deleteStudentAccount(user, { exec, storage: bucket });
  if (!r.ok) return r;
  redirect("/sign-out");
}
