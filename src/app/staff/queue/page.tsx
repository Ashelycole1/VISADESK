import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata = { title: "Triage queue" };

export default function Page() {
  return <ComingSoon title="Triage queue" what="Every student who needs action, most urgent first, with a side panel to act without leaving the list." back={{ href: "/staff", label: "Back to the overview" }} />;
}
