import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { homeFor } from "@/server/auth/route";

async function SendHome(): Promise<null> {
  const user = await requireUser();
  redirect(homeFor(user.role));
}

/** After sign-in: send each person to their own area. */
export default function Page() {
  return (
    <Suspense>
      <SendHome />
    </Suspense>
  );
}
