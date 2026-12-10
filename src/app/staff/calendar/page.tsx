import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata = { title: "Expiry calendar" };

export default function Page() {
  return <ComingSoon title="Expiry calendar" what="Pass end dates by day, so the office can see the busy weeks coming." back={{ href: "/staff", label: "Back to the overview" }} />;
}
