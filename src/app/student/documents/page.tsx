import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata = { title: "Documents" };

export default function Page() {
  return <ComingSoon title="Documents" what="Photograph your documents with your phone. Each photo is checked and shrunk before it is sent." back={{ href: "/student", label: "Back to home" }} />;
}
