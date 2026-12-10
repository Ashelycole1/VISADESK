"use server";
import { redirect } from "next/navigation";
import { kampalaToday } from "@/domain/status/rules";
import { validateProfile, type ProfileField, type ProfileInput } from "@/domain/student/profile";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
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
