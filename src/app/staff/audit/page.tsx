import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata = { title: "Audit log" };

export default function Page() {
  return <ComingSoon title="Audit log" what="Every sign-in, document view and change, with who did it and when. It cannot be edited." back={{ href: "/staff", label: "Back to the overview" }} />;
}
