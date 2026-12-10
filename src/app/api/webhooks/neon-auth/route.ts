import { NextResponse } from "next/server";
import { handleAuthEvent } from "@/server/auth/auth-events";
import { neonAuthKey, verifyNeonWebhook } from "@/server/auth/webhook";
import { exec } from "@/server/db-exec";
import { appUrl, smtpSender } from "@/server/mail/send";

/** Neon Auth calls this for send.otp, so sign-in codes go out in the Visa Desk design. */
export async function POST(request: Request) {
  const body = await request.text();
  const ok = await verifyNeonWebhook(
    {
      body,
      signature: request.headers.get("neon-better-auth-signature") ?? "",
      kid: request.headers.get("neon-better-auth-signature-kid") ?? "",
      timestamp: request.headers.get("neon-better-auth-timestamp") ?? "",
    },
    neonAuthKey,
  );
  if (!ok) return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  try {
    const result = await handleAuthEvent(JSON.parse(body), { exec, send: smtpSender, appUrl: appUrl() });
    return NextResponse.json({ result });
  } catch {
    console.error("auth webhook: sending the sign-in code failed");
    return NextResponse.json({ error: "Could not send" }, { status: 503 });
  }
}
