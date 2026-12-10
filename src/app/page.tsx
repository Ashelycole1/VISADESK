import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";
import { Landing } from "@/components/landing/landing";

/** Signed-in people go straight to their own area; everyone else reads the notice. */
async function SendSignedInHome(): Promise<null> {
  if (await getSession()) redirect("/home");
  return null;
}

export default function Page() {
  return (
    <>
      <Suspense>
        <SendSignedInHome />
      </Suspense>
      <Landing />
    </>
  );
}
