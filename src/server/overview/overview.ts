import { PENALTY_USD_PER_DAY } from "@/domain/policy";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

export type StaffOverview = {
  students: number;
  expired: number;
  endingIn30: number;
  noPassRecord: number;
  awaitingVerification: number;
  /** Estimated overstay penalties across every expired student, in USD. */
  penaltyUsd: number;
};

/** The headline numbers for the staff overview, from the live student_status view. */
export async function staffOverview(exec: Exec): Promise<StaffOverview> {
  const { rows } = await exec(
    `SELECT count(*)::int                                          AS students,
            count(*) FILTER (WHERE st.validity = 'expired')::int  AS expired,
            count(*) FILTER (WHERE st.validity = 'urgent')::int   AS ending_in_30,
            count(*) FILTER (WHERE st.validity = 'no_record')::int AS no_pass_record,
            count(*) FILTER (WHERE s.verification = 'pending')::int AS awaiting,
            COALESCE(sum(st.overstay_days), 0)::int                AS overstay_days
       FROM student_status st JOIN students s ON s.id = st.student_id`,
  );
  const r = rows[0];
  return {
    students: Number(r.students),
    expired: Number(r.expired),
    endingIn30: Number(r.ending_in_30),
    noPassRecord: Number(r.no_pass_record),
    awaitingVerification: Number(r.awaiting),
    penaltyUsd: Number(r.overstay_days) * PENALTY_USD_PER_DAY,
  };
}
