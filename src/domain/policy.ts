/**
 * The office's default rules. Seeds write these into settings (where an admin can change them);
 * public pages quote them. Pure data, no I/O.
 */
export const PENALTY_USD_PER_DAY = 20;
export const FEE_USD = 100;
export const PASS_MONTHS = [3, 6, 12] as const;
export const REMINDER_DAYS = [90, 60, 30, 14, 7, 0] as const;
export const OVERDUE_EVERY_DAYS = 7;

/** Nationalities that pay no pass fee by default, ISO alpha-2 → English name. */
export const FEE_EXEMPT: Record<string, string> = {
  BI: "Burundi",
  KE: "Kenya",
  RW: "Rwanda",
  SS: "South Sudan",
  TZ: "Tanzania",
};

export type DocumentType = {
  code: string;
  label: string;
  hint: string;
  pages: number;
  appliesTo: "all" | "continuing" | "new";
};

export const DOCUMENT_TYPES: readonly DocumentType[] = [
  { code: "visa_page", label: "Current visa or student pass page", hint: "The page with your current pass and its end date", pages: 1, appliesTo: "all" },
  { code: "passport_data", label: "Passport data page", hint: "The page with your photo and passport number", pages: 1, appliesTo: "all" },
  { code: "student_id", label: "Student ID card", hint: "Front of the card", pages: 1, appliesTo: "all" },
  { code: "proof_of_registration", label: "Proof of Registration", hint: "Current semester, stamped by the Registrar", pages: 1, appliesTo: "all" },
  { code: "admission_letter", label: "Admission letter", hint: "Both pages of your acceptance letter", pages: 2, appliesTo: "all" },
  { code: "fees_statement", label: "Fees statement", hint: "Tuition statement from Accounts", pages: 1, appliesTo: "all" },
  { code: "exam_results", label: "Exam results", hint: "Stamped results from last semester", pages: 1, appliesTo: "continuing" },
];
