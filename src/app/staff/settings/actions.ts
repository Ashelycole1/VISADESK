"use server";
import { revalidatePath } from "next/cache";
import { setFeeExempt, updateSetting } from "@/server/admin/settings";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";

type Result = { ok: true } | { ok: false; error: string };

export async function updateSettingAction(key: string, value: string): Promise<Result> {
  const r = await updateSetting(await requireRole("admin"), key, value, exec);
  if (r.ok) revalidatePath("/staff", "layout");
  return r;
}

export async function setFeeExemptAction(codes: string[]): Promise<Result> {
  const r = await setFeeExempt(await requireRole("admin"), codes, exec);
  if (r.ok) revalidatePath("/staff", "layout");
  return r;
}
