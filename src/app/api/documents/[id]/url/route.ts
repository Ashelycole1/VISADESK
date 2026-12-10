import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { bucket } from "@/server/documents/storage";
import { documentUrl } from "@/server/documents/uploads";

/** A 5-minute view link for the owner or staff. Anyone else gets 404, never the link. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const url = await documentUrl(user, (await params).id, { exec, storage: bucket });
  return url ? NextResponse.json({ url }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
