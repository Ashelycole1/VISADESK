/** "Grace Akello" → "GA"; falls back to the first letter of an email. */
export function initials(name: string): string {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export const firstName = (name: string) => name.replace(/@.*/, "").split(/[\s._-]+/)[0] || name;
