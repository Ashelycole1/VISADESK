import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata = { title: "Review photos" };

export default function Page() {
  return <ComingSoon title="Review photos" what="Students' document photos waiting for an officer to approve or send back with a reason." back={{ href: "/staff", label: "Back to the overview" }} />;
}
