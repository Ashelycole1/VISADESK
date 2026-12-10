import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata = { title: "Settings" };

export default function Page() {
  return <ComingSoon title="Settings" what="Fees, penalties, reminder days and allowed email domains, editable by the system admin." back={{ href: "/staff", label: "Back to the overview" }} />;
}
