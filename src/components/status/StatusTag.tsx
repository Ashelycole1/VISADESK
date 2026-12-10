import { validityLabel, type PassStatus, type Validity } from "@/domain/status/rules";

const TONE: Record<Validity, string> = {
  expired: "tag-red",
  urgent: "tag-amber",
  watch: "tag-amber",
  valid: "tag-green",
  no_record: "tag-grey",
};

/** A pass status as a 22px tag: a dot plus words, never colour alone. */
export function StatusTag({ status }: { status: PassStatus }) {
  return <span className={`tag ${TONE[status.validity]}`}>{validityLabel(status)}</span>;
}
