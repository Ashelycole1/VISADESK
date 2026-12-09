import { redirect } from "next/navigation";

// Task 6 replaces this with a redirect by role.
export default function Home() {
  redirect("/sign-in");
}
