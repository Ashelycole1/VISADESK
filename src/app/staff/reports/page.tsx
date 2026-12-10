import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata = { title: "Reports" };

export default function Page() {
  return <ComingSoon title="Reports" what="Expiring and expired lists, renewals completed and overstay exposure, ready to download." back={{ href: "/staff", label: "Back to the overview" }} />;
}
