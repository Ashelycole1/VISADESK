import type { Role } from "@/db/schema";

export type { Role };

export function homeFor(role: Role): "/student" | "/staff" {
  return role === "student" ? "/student" : "/staff";
}

const inSection = (path: string, section: string) => path === section || path.startsWith(section + "/");

/** Which top-level sections a role may open. Server code still checks the role on every query. */
export function canAccess(role: Role, path: string): boolean {
  if (inSection(path, "/staff/admin")) return role === "admin";
  if (inSection(path, "/staff")) return role !== "student";
  if (inSection(path, "/student")) return role === "student";
  return false;
}
