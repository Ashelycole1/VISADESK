import iso from "i18n-iso-countries";
import en from "i18n-iso-countries/langs/en.json";
import worldCountries from "world-countries";

/** Runs one parameterised statement. Fits PGlite's query() and the Neon driver's query(). */
export type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>; // eslint-disable-line @typescript-eslint/no-explicit-any

iso.registerLocale(en);

/** Citizens are not tracked. */
const NOT_SELECTABLE = new Set(["UG"]);
/** Default fee exemptions (editable in Settings later): Burundi, Kenya, Rwanda, South Sudan, Tanzania. */
const FEE_EXEMPT = new Set(["BI", "KE", "RW", "SS", "TZ"]);

const DOCUMENT_TYPES = [
  { code: "visa_page", label: "Current visa or student pass page", hint: "The page with your current pass and its end date", pages: 1, appliesTo: "all" },
  { code: "passport_data", label: "Passport data page", hint: "The page with your photo and passport number", pages: 1, appliesTo: "all" },
  { code: "student_id", label: "Student ID card", hint: "Front of the card", pages: 1, appliesTo: "all" },
  { code: "proof_of_registration", label: "Proof of Registration", hint: "Current semester, stamped by the Registrar", pages: 1, appliesTo: "all" },
  { code: "admission_letter", label: "Admission letter", hint: "Both pages of your acceptance letter", pages: 2, appliesTo: "all" },
  { code: "fees_statement", label: "Fees statement", hint: "Tuition statement from Accounts", pages: 1, appliesTo: "all" },
  { code: "exam_results", label: "Exam results", hint: "Stamped results from last semester", pages: 1, appliesTo: "continuing" },
] as const;

export const DEFAULT_SETTINGS: Record<string, unknown> = {
  reminder_days: [90, 60, 30, 14, 7, 0],
  overdue_every_days: 7,
  fee_usd: 100,
  penalty_usd_per_day: 20,
  allowed_domains: ["cavendish.ac.ug"],
  email_daily_cap: 100,
  reply_to: "dos@cavendish.ac.ug",
  retention_months: 12,
};

type CountryRow = { code: string; name: string; demonym: string | null; region: string | null };

export function countryRows(): CountryRow[] {
  const byCode = new Map(worldCountries.map((c) => [c.cca2, c]));
  return Object.keys(iso.getAlpha2Codes())
    .sort()
    .map((code) => {
      const w = byCode.get(code);
      return {
        code,
        name: iso.getName(code, "en", { select: "official" }) ?? w?.name.common ?? code,
        demonym: w?.demonyms?.eng?.m || null,
        region: w?.region || null,
      };
    });
}

/** Idempotent: existing rows and edited settings are left alone. */
export async function seed(exec: Exec): Promise<void> {
  const countries = countryRows();
  await exec(
    `INSERT INTO countries (code, name, demonym, region, fee_exempt, selectable)
     SELECT * FROM unnest($1::char(2)[], $2::text[], $3::text[], $4::text[], $5::boolean[], $6::boolean[])
     ON CONFLICT (code) DO NOTHING`,
    [
      countries.map((c) => c.code),
      countries.map((c) => c.name),
      countries.map((c) => c.demonym),
      countries.map((c) => c.region),
      countries.map((c) => FEE_EXEMPT.has(c.code)),
      countries.map((c) => !NOT_SELECTABLE.has(c.code)),
    ],
  );

  for (const [i, d] of DOCUMENT_TYPES.entries()) {
    await exec(
      `INSERT INTO document_types (code, label, hint, pages, applies_to, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (code) DO NOTHING`,
      [d.code, d.label, d.hint, d.pages, d.appliesTo, i + 1],
    );
  }

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await exec("INSERT INTO settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING", [key, JSON.stringify(value)]);
  }
}

export type CountryMatch = { code: string; name: string; demonym: string | null; fee_exempt: boolean };

/**
 * Country search for the nationality combobox: exact code first, then name or demonym prefix,
 * then trigram similarity (tolerates typos). Uganda is never offered. At most 10 results.
 */
export async function searchCountries(q: string, exec: Exec): Promise<CountryMatch[]> {
  const term = q.trim();
  if (!term) return [];
  const { rows } = await exec(
    `SELECT code, name, demonym, fee_exempt
       FROM countries
      WHERE selectable
        AND (code = upper($1)
             OR name ILIKE $2 OR demonym ILIKE $2
             OR similarity(name, $1) > 0.3 OR similarity(coalesce(demonym, ''), $1) > 0.3)
      ORDER BY (code = upper($1)) DESC,
               (name ILIKE $2 OR demonym ILIKE $2) DESC,
               greatest(similarity(name, $1), similarity(coalesce(demonym, ''), $1)) DESC,
               name
      LIMIT 10`,
    [term, term.replace(/[%_\\]/g, "\\$&") + "%"],
  );
  return rows as CountryMatch[];
}
