import { House, LifeBuoy, MessageSquare, Upload } from "lucide-react";

/** The student's four places, shared by the phone tab bar and the desktop header. */
export const STUDENT_TABS = [
  { href: "/student", label: "Home", icon: House },
  { href: "/student/documents", label: "Documents", icon: Upload },
  { href: "/student/messages", label: "Messages", icon: MessageSquare },
  { href: "/student/help", label: "Help", icon: LifeBuoy },
] as const;

export const isCurrentTab = (href: string, pathname: string) => (href === "/student" ? pathname === "/student" : pathname.startsWith(href));

/** The content column: a phone column on small screens, a wider two-column canvas on desktop. */
export const STUDENT_PAGE = "mx-auto max-w-xl px-4 lg:max-w-5xl lg:px-8";
