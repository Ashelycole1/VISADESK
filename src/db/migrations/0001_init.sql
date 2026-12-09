-- 0001_init: Visa Desk schema. Plain SQL is the source of truth; src/db/schema.ts mirrors it for typed queries.

-- Today's date in Kampala. Tests may pin it with SET app.today = 'YYYY-MM-DD'; app code never does.
CREATE FUNCTION app_today() RETURNS date LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('app.today', true), '')::date,
                  (now() AT TIME ZONE 'Africa/Kampala')::date)
$$;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS citext;

-- Reference: ALL countries (ISO 3166-1), seeded once
CREATE TABLE countries (
  code         char(2) PRIMARY KEY,            -- ISO alpha-2, e.g. 'KE'
  name         text NOT NULL,                  -- 'Kenya'
  demonym      text,                           -- 'Kenyan'
  region       text,                           -- 'Africa', 'Asia', ...
  fee_exempt   boolean NOT NULL DEFAULT false, -- KE, TZ, RW, BI, SS = true (editable in Settings)
  selectable   boolean NOT NULL DEFAULT true   -- UG = false (citizens are not tracked)
);
CREATE INDEX countries_name_trgm ON countries USING gin (name gin_trgm_ops);

-- Login accounts live in Neon Auth (neon_auth schema); this is the app profile and role.
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id  text UNIQUE NOT NULL,
  email         citext UNIQUE NOT NULL,
  role          text NOT NULL CHECK (role IN ('student','officer','admin','auditor')),
  name          text NOT NULL,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE students (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid UNIQUE REFERENCES users(id),
  student_number     text UNIQUE NOT NULL,
  full_name          text NOT NULL,              -- as in passport
  email              citext UNIQUE NOT NULL,
  phone              text,                       -- E.164, e.g. +2547...
  faculty            text,
  programme          text,
  year_of_study      int CHECK (year_of_study BETWEEN 1 AND 7),
  intake             text,                       -- e.g. 'Aug 2025'
  is_continuing      boolean NOT NULL DEFAULT false,
  nationality_code   char(2) NOT NULL REFERENCES countries(code),
  passport_number    text,                       -- shown masked except to admins
  passport_expiry    date,
  verification       text NOT NULL DEFAULT 'pending' CHECK (verification IN ('pending','verified')),
  is_active          boolean NOT NULL DEFAULT true,
  left_on            date,                       -- graduation / withdrawal
  purge_after        date,                       -- left_on + 12 months
  consent_at         timestamptz,                -- privacy notice accepted
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX students_search ON students USING gin
  ((full_name || ' ' || student_number || ' ' || email::text) gin_trgm_ops);
CREATE INDEX students_nationality ON students(nationality_code);

-- One row per pass period (a renewal adds a new row)
CREATE TABLE pass_records (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pass_type        text NOT NULL DEFAULT 'student_pass',
  issue_date       date,
  expiry_date      date NOT NULL,
  duration_months  int CHECK (duration_months IN (3,6,12)),
  fee_status       text NOT NULL DEFAULT 'unpaid' CHECK (fee_status IN ('unpaid','paid','exempt')),
  fee_paid_on      date,
  expiry_verified  boolean NOT NULL DEFAULT false,
  verified_by      uuid REFERENCES users(id),
  verified_at      timestamptz,
  is_current       boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_current_pass ON pass_records(student_id) WHERE is_current;
CREATE INDEX pass_expiry ON pass_records(expiry_date) WHERE is_current;

-- One row per renewal attempt (the workflow)
CREATE TABLE renewal_cases (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  from_pass_id     uuid REFERENCES pass_records(id),     -- pass being renewed (null for a first pass)
  status           text NOT NULL DEFAULT 'documents_pending' CHECK (status IN
                   ('documents_pending','under_review','ready','submitted','renewed','closed')),
  submitted_on     date,                                  -- handed to immigration
  new_pass_id      uuid REFERENCES pass_records(id),      -- set when renewed
  opened_at        timestamptz NOT NULL DEFAULT now(),
  closed_at        timestamptz
);
CREATE UNIQUE INDEX one_open_case ON renewal_cases(student_id) WHERE status NOT IN ('renewed','closed');

-- Configurable document list
CREATE TABLE document_types (
  code         text PRIMARY KEY,   -- visa_page, passport_data, student_id, proof_of_registration,
                                   -- admission_letter, fees_statement, exam_results
  label        text NOT NULL,      -- 'Proof of Registration'
  hint         text,               -- 'Current semester, stamped'
  pages        int  NOT NULL DEFAULT 1,           -- admission_letter = 2
  applies_to   text NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all','continuing','new')),
  sort_order   int  NOT NULL,
  is_active    boolean NOT NULL DEFAULT true
);

CREATE TABLE documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  case_id       uuid REFERENCES renewal_cases(id),
  doc_type      text NOT NULL REFERENCES document_types(code),
  page          int  NOT NULL DEFAULT 1,
  version       int  NOT NULL DEFAULT 1,
  storage_key   text NOT NULL UNIQUE,
  size_bytes    int  NOT NULL CHECK (size_bytes <= 1048576),
  width         int, height int,
  sha256        char(64) NOT NULL,
  status        text NOT NULL DEFAULT 'uploaded'
                CHECK (status IN ('uploaded','approved','rejected','superseded')),
  reject_reasons text[],
  reject_note   text,
  reviewed_by   uuid REFERENCES users(id),
  reviewed_at   timestamptz,
  uploaded_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_live_doc ON documents(student_id, case_id, doc_type, page) NULLS NOT DISTINCT
  WHERE status <> 'superseded';
CREATE INDEX review_queue ON documents(uploaded_at) WHERE status = 'uploaded';

-- Reminder de-duplication: one row per (pass, kind, period)
CREATE TABLE reminders_log (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pass_id     uuid NOT NULL REFERENCES pass_records(id) ON DELETE CASCADE,
  kind        text NOT NULL,        -- d90 | d60 | d30 | d14 | d7 | d0 | overdue
  period      int  NOT NULL DEFAULT 0,  -- overdue: week number after expiry (1, 2, 3, ...)
  channel     text NOT NULL DEFAULT 'email',
  outbox_id   uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pass_id, kind, period)
);

-- Every outgoing email goes through the outbox (priority + daily cap)
CREATE TABLE email_outbox (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_email      citext NOT NULL,
  template      text NOT NULL,      -- reminder_d30, doc_rejected, staff_digest, ...
  data          jsonb NOT NULL,
  priority      int  NOT NULL,      -- 1 events, 2 reminders, 3 digests (sign-in codes go via Neon Auth)
  status        text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed')),
  attempts      int  NOT NULL DEFAULT 0,
  not_before    timestamptz NOT NULL DEFAULT now(),
  sent_at       timestamptz,
  provider_id   text,
  last_error    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outbox_ready ON email_outbox(priority, not_before) WHERE status = 'queued';

CREATE TABLE notes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  author_id   uuid NOT NULL REFERENCES users(id),
  body        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id         bigserial PRIMARY KEY,
  actor_id   uuid REFERENCES users(id),
  action     text NOT NULL,        -- document.view, document.approve, pass.edit, export.students, auth.signin ...
  entity     text, entity_id uuid,
  meta       jsonb,                -- never store image bytes or full passport numbers
  ip         inet,
  at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_by uuid, updated_at timestamptz DEFAULT now());
-- keys: reminder_days [90,60,30,14,7,0], overdue_every_days 7, fee_usd 100, penalty_usd_per_day 20,
--       allowed_domains, email_daily_cap 100, reply_to, retention_months 12

-- Live status: validity is computed when read, from the Kampala date
CREATE VIEW student_status AS
WITH today AS (SELECT app_today() AS d)
SELECT s.id AS student_id,
       p.id AS pass_id,
       p.expiry_date,
       p.expiry_date - t.d                         AS days_left,
       CASE
         WHEN p.id IS NULL                 THEN 'no_record'
         WHEN p.expiry_date <  t.d         THEN 'expired'
         WHEN p.expiry_date - t.d <= 30    THEN 'urgent'
         WHEN p.expiry_date - t.d <= 90    THEN 'watch'
         ELSE 'valid'
       END                                         AS validity,
       GREATEST(t.d - p.expiry_date, 0)            AS overstay_days,
       COALESCE(c.status, 'not_started')           AS case_status,
       (s.passport_expiry IS NOT NULL
        AND p.expiry_date IS NOT NULL
        AND s.passport_expiry < p.expiry_date + INTERVAL '6 months') AS passport_warning
FROM students s
CROSS JOIN today t
LEFT JOIN pass_records p  ON p.student_id = s.id AND p.is_current
LEFT JOIN renewal_cases c ON c.student_id = s.id AND c.status NOT IN ('renewed','closed')
WHERE s.is_active;

-- students.updated_at follows every update
CREATE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER students_touch BEFORE UPDATE ON students FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- audit_log is append-only for every role, the owner included
CREATE FUNCTION audit_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END $$;
CREATE TRIGGER audit_log_no_change BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_append_only();

-- The app connects as app_user (DATABASE_URL); migrations run as the owner (DATABASE_URL_OWNER).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT USAGE ON SCHEMA public TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
    REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM app_user;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
  END IF;
END $$;
