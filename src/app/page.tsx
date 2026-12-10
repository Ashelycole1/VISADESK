import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { homeFor } from "@/server/auth/route";

async function SendHome(): Promise<null> {
  const user = await requireUser();
  redirect(homeFor(user.role));
}

/** Sends each signed-in person to their own home. */
export default function Home() {
  return (
    <Suspense>
      <SendHome />
    </Suspense>
  );
}
