import { NextResponse } from "next/server";
import { sendDueEmails } from "@/server/mail/send";

/** Sends queued emails. Called by Vercel Cron with the CRON_SECRET bearer token. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(await sendDueEmails());
}
