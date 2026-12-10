import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata = { title: "Get help" };

export default function Page() {
  return <ComingSoon title="Get help" what="Answers to common questions, and how to reach the Dean of Students office." back={{ href: "/student", label: "Back to home" }} />;
}
