/** Removes personal data from error reports before they leave the app (TECHNICAL-DESIGN section 12). Pure. */

const PATTERNS: [RegExp, string][] = [
  [/[^\s@"'<>(),;:]+@[^\s@"'<>(),;:]+\.[a-z]{2,}/gi, "[email]"],
  [/\bCU\/\d{4}\/\d+\b/gi, "[student]"],
  [/\b[A-Z]{1,2}\d{6,8}\b/g, "[number]"],
];

export function scrubText(s: string): string {
  return PATTERNS.reduce((t, [re, to]) => t.replace(re, to), s);
}

type Event = {
  message?: string;
  user?: unknown;
  request?: { url?: string; cookies?: unknown; data?: unknown; headers?: Record<string, string>; query_string?: unknown };
  exception?: { values?: { value?: string }[] };
  breadcrumbs?: { message?: string }[];
};

export function scrubEvent<T extends Event>(event: T): T {
  const e = { ...event };
  delete e.user;
  if (e.request) {
    const ua = e.request.headers?.["user-agent"];
    e.request = { url: e.request.url ? scrubText(e.request.url.split("?")[0]) : undefined, ...(ua ? { headers: { "user-agent": ua } } : {}) };
    if (e.request.url === undefined) delete e.request.url;
  }
  if (e.message) e.message = scrubText(e.message);
  if (e.exception?.values) e.exception = { ...e.exception, values: e.exception.values.map((v) => ({ ...v, value: v.value && scrubText(v.value) })) };
  if (e.breadcrumbs) e.breadcrumbs = e.breadcrumbs.map((b) => ({ ...b, message: b.message && scrubText(b.message) }));
  return e;
}
