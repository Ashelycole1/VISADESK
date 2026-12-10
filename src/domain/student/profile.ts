/** Student profile rules (PRD FR-4 to FR-6c). Pure: no I/O. */

export type Country = { code: string; name: string; demonym: string | null; feeExempt: boolean };

/**
 * Filters every country by what the student types: an exact code ("KE") first, then names and
 * demonyms that start with it ("ken", "Kenyan"), then names that contain it. Ties sort by name.
 */
export function filterCountries<C extends Country>(list: C[], query: string): C[] {
  const q = query.trim().toLowerCase();
  const byName = (a: C, b: C) => a.name.localeCompare(b.name);
  if (!q) return [...list].sort(byName);
  const score = (c: C) => {
    const name = c.name.toLowerCase();
    const demonym = (c.demonym ?? "").toLowerCase();
    if (c.code.toLowerCase() === q) return 0;
    if (name.startsWith(q)) return 1;
    if (demonym.startsWith(q)) return 2;
    if (name.includes(q)) return 3;
    if (demonym.includes(q)) return 4;
    return -1;
  };
  return list
    .map((c) => [score(c), c] as const)
    .filter(([s]) => s >= 0)
    .sort(([a, x], [b, y]) => a - b || byName(x, y))
    .map(([, c]) => c);
}

export type ProfileInput = Partial<
  Record<
    | "fullName"
    | "studentNumber"
    | "faculty"
    | "programme"
    | "yearOfStudy"
    | "intake"
    | "isContinuing"
    | "phone"
    | "nationalityCode"
    | "passportNumber"
    | "passportExpiry"
    | "consent",
    string
  >
>;

export type Profile = {
  fullName: string;
  studentNumber: string;
  faculty: string | null;
  programme: string | null;
  yearOfStudy: number | null;
  intake: string | null;
  isContinuing: boolean;
  phone: string;
  nationalityCode: string;
  passportNumber: string;
  passportExpiry: string;
};

export type ProfileField = keyof ProfileInput;
export type ProfileResult = { ok: true; value: Profile } | { ok: false; errors: Partial<Record<ProfileField, string>> };

const text = (v: string | undefined) => (v ?? "").trim().replace(/\s+/g, " ");
const optional = (v: string | undefined) => text(v) || null;

/** Checks and cleans the profile form. `today` is Kampala's date (YYYY-MM-DD). */
export function validateProfile(input: ProfileInput, today: string): ProfileResult {
  const errors: Partial<Record<ProfileField, string>> = {};

  const fullName = text(input.fullName);
  if (!fullName) errors.fullName = "Enter your full name as it appears in your passport";

  const studentNumber = text(input.studentNumber).replace(/\s/g, "").toUpperCase();
  if (!studentNumber) errors.studentNumber = "Enter your student number";

  const yearText = text(input.yearOfStudy);
  const yearOfStudy = yearText ? Number(yearText) : null;
  if (yearOfStudy !== null && !(Number.isInteger(yearOfStudy) && yearOfStudy >= 1 && yearOfStudy <= 7)) {
    errors.yearOfStudy = "Choose a year between 1 and 7";
  }

  const phone = text(input.phone).replace(/[\s()-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    errors.phone = "Enter your phone number with the country code, for example +256 772 123456";
  }

  const nationalityCode = text(input.nationalityCode).toUpperCase();
  if (!nationalityCode) errors.nationalityCode = "Choose your nationality";
  else if (nationalityCode === "UG") {
    errors.nationalityCode = "Ugandan citizens do not need a student pass. Choose the passport you entered Uganda on";
  }

  const passportNumber = text(input.passportNumber).replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z0-9]{5,20}$/.test(passportNumber)) errors.passportNumber = "Enter your passport number as printed in your passport";

  const passportExpiry = text(input.passportExpiry);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(passportExpiry)) errors.passportExpiry = "Enter your passport's expiry date";
  else if (passportExpiry < today) {
    errors.passportExpiry = "This passport has expired. Enter the passport you will renew your pass with";
  }

  if (input.consent !== "on") errors.consent = "Tick the box to agree before you continue";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      fullName,
      studentNumber,
      faculty: optional(input.faculty),
      programme: optional(input.programme),
      yearOfStudy,
      intake: optional(input.intake),
      isContinuing: input.isContinuing === "continuing",
      phone,
      nationalityCode,
      passportNumber,
      passportExpiry,
    },
  };
}

/** FR-6c: warn when the passport ends before, or within 6 months after, the pass ends. */
export function passportWarning(passportExpiry: string | null, passExpiry: string | null): boolean {
  if (!passportExpiry || !passExpiry) return false;
  const limit = new Date(`${passExpiry}T00:00:00Z`);
  limit.setUTCMonth(limit.getUTCMonth() + 6);
  return passportExpiry < limit.toISOString().slice(0, 10);
}
