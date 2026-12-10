import { passportWarning, type Country, type Profile, type ProfileResult } from "@/domain/student/profile";
import type { AppUser } from "@/server/auth/resolve";
import { audit } from "@/server/audit/audit";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

export type StoredProfile = Profile & {
  id: string;
  email: string;
  countryName: string;
  feeExempt: boolean;
  verification: "pending" | "verified";
  consentGiven: boolean;
  passExpiry: string | null;
  passportWarning: boolean;
};

/** Every country a student may choose (Uganda is not selectable), by name. */
export async function listCountries(exec: Exec): Promise<Country[]> {
  const { rows } = await exec("SELECT code, name, demonym, fee_exempt FROM countries WHERE selectable ORDER BY name");
  return rows.map((r) => ({
    code: String(r.code),
    name: String(r.name),
    demonym: r.demonym == null ? null : String(r.demonym),
    feeExempt: Boolean(r.fee_exempt),
  }));
}

/** The signed-in student's profile, or null if they have not filled it in yet. */
export async function getProfile(userId: string, exec: Exec): Promise<StoredProfile | null> {
  const { rows } = await exec(
    `SELECT s.id, s.full_name, s.student_number, s.faculty, s.programme, s.year_of_study, s.intake, s.is_continuing,
            s.phone, s.nationality_code, s.passport_number, to_char(s.passport_expiry, 'YYYY-MM-DD') AS passport_expiry,
            s.email::text AS email, s.verification, s.consent_at IS NOT NULL AS consent_given,
            c.name AS country_name, c.fee_exempt,
            to_char(st.expiry_date, 'YYYY-MM-DD') AS pass_expiry
       FROM students s
       JOIN countries c ON c.code = s.nationality_code
       LEFT JOIN student_status st ON st.student_id = s.id
      WHERE s.user_id = $1`,
    [userId],
  );
  const r = rows[0];
  if (!r) return null;
  const passportExpiry = r.passport_expiry == null ? "" : String(r.passport_expiry);
  const passExpiry = r.pass_expiry == null ? null : String(r.pass_expiry);
  return {
    id: String(r.id),
    fullName: String(r.full_name),
    studentNumber: String(r.student_number),
    faculty: (r.faculty as string | null) ?? null,
    programme: (r.programme as string | null) ?? null,
    yearOfStudy: r.year_of_study == null ? null : Number(r.year_of_study),
    intake: (r.intake as string | null) ?? null,
    isContinuing: Boolean(r.is_continuing),
    phone: String(r.phone ?? ""),
    nationalityCode: String(r.nationality_code),
    passportNumber: String(r.passport_number ?? ""),
    passportExpiry,
    email: String(r.email),
    countryName: String(r.country_name),
    feeExempt: Boolean(r.fee_exempt),
    verification: r.verification as "pending" | "verified",
    consentGiven: Boolean(r.consent_given),
    passExpiry,
    passportWarning: passportWarning(passportExpiry || null, passExpiry),
  };
}

/**
 * Saves a validated profile. A record the office already holds under the same student number is
 * linked to this account (and stays verified); otherwise a new record waits for the office to confirm it.
 */
export async function saveProfile(user: AppUser, p: Profile, exec: Exec): Promise<{ ok: true } | Extract<ProfileResult, { ok: false }>> {
  const country = (await exec("SELECT selectable FROM countries WHERE code = $1", [p.nationalityCode])).rows[0];
  if (!country || !country.selectable) {
    return { ok: false, errors: { nationalityCode: "Choose your nationality from the list" } };
  }

  const own = (await exec("SELECT id FROM students WHERE user_id = $1", [user.id])).rows[0];
  const byNumber = (await exec("SELECT id, user_id FROM students WHERE student_number = $1", [p.studentNumber])).rows[0];
  if (byNumber && byNumber.user_id !== user.id && (byNumber.user_id || own)) {
    return {
      ok: false,
      errors: { studentNumber: "This student number is already linked to another account. Contact the Dean of Students office" },
    };
  }

  const values = [
    p.fullName,
    p.studentNumber,
    p.faculty,
    p.programme,
    p.yearOfStudy,
    p.intake,
    p.isContinuing,
    p.phone,
    p.nationalityCode,
    p.passportNumber,
    p.passportExpiry,
    user.email,
    user.id,
  ];
  const targetId = own?.id ?? byNumber?.id;
  let id: string;
  if (targetId) {
    await exec(
      `UPDATE students SET full_name = $1, student_number = $2, faculty = $3, programme = $4, year_of_study = $5,
              intake = $6, is_continuing = $7, phone = $8, nationality_code = $9, passport_number = $10,
              passport_expiry = $11, email = $12, user_id = $13, consent_at = COALESCE(consent_at, now())
        WHERE id = $14`,
      [...values, targetId],
    );
    id = String(targetId);
  } else {
    const { rows } = await exec(
      `INSERT INTO students (full_name, student_number, faculty, programme, year_of_study, intake, is_continuing, phone,
                             nationality_code, passport_number, passport_expiry, email, user_id, consent_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now()) RETURNING id`,
      values,
    );
    id = String(rows[0].id);
  }

  await audit(
    { actorId: user.id, action: "student.profile", entity: "students", entityId: id, meta: { linked: Boolean(byNumber && !own) } },
    exec,
  );
  return { ok: true };
}
