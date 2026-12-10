"use server";
import { revalidatePath } from "next/cache";
import { createStaff, setActive, setRole, verifyStudent, type StaffRole } from "@/server/admin/staff";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import type { Role } from "@/server/auth/route";

export type AddPersonState = { error?: string; added?: string } | null;

export async function addPersonAction(_prev: AddPersonState, form: FormData): Promise<AddPersonState> {
  const admin = await requireRole("admin");
  const email = String(form.get("email") ?? "");
  try {
    await createStaff(admin, { email, name: String(form.get("name") ?? ""), role: String(form.get("role") ?? "") as StaffRole }, exec);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Something went wrong. Try again." };
  }
  revalidatePath("/staff/admin/people");
  return { added: email.trim().toLowerCase() };
}

export async function changeRoleAction(form: FormData) {
  const admin = await requireRole("admin");
  await setRole(admin, String(form.get("userId")), String(form.get("role")) as Role, exec);
  revalidatePath("/staff/admin/people");
}

export async function setActiveAction(form: FormData) {
  const admin = await requireRole("admin");
  await setActive(admin, String(form.get("userId")), form.get("active") === "true", exec);
  revalidatePath("/staff/admin/people", "layout");
  revalidatePath("/staff/admin/sign-in-problems");
}

export async function confirmStudentAction(form: FormData) {
  const admin = await requireRole("admin");
  await verifyStudent(admin, String(form.get("studentId")), exec);
  revalidatePath("/staff/admin/sign-in-problems");
  revalidatePath("/staff");
}
