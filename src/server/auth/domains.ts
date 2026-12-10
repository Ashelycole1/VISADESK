/**
 * True when the address is on one of the allowed domains or a subdomain of one.
 * Uses the part after the last "@", so "a@gmail.com@cavendish.ac.ug" style tricks fail on the local part.
 */
/** Shown and checked in the browser before a code is sent; the server re-checks against Settings. */
export const DEFAULT_ALLOWED_DOMAINS = ["cavendish.ac.ug"];

export function isAllowedEmail(email: string, domains: string[]): boolean {
  const address = email.trim().toLowerCase();
  const at = address.lastIndexOf("@");
  if (at <= 0 || at === address.length - 1) return false;
  if (address.indexOf("@") !== at) return false;
  const host = address.slice(at + 1);
  return domains.some((d) => {
    const domain = d.trim().toLowerCase();
    return domain !== "" && (host === domain || host.endsWith("." + domain));
  });
}
