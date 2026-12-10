import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata = { title: "Messages" };

export default function Page() {
  return <ComingSoon title="Messages" what="Notes from the office about your documents and renewal." back={{ href: "/student", label: "Back to home" }} />;
}
