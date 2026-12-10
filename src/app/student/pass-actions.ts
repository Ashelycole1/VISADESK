"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { enterOwnExpiry } from "@/server/passes/passes";

export async function enterExpiryAction(expiry: string) {
  const r = await enterOwnExpiry(await requireRole("student"), expiry, exec);
  if (r.ok) revalidatePath("/student");
  return r;
}
