/**
 * Typed mirror of src/db/migrations/*.sql for queries. Never used to generate migrations:
 * when the SQL changes, change this file to match, column for column.
 */
import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  char,
  customType,
  date,
  inet,
  integer,
  jsonb,
  pgTable,
  pgView,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const citext = customType<{ data: string }>({ dataType: () => "citext" });
const ts = (name: string) => timestamp(name, { withTimezone: true });

export const countries = pgTable("countries", {
  code: char("code", { length: 2 }).primaryKey(),
  name: text("name").notNull(),
  demonym: text("demonym"),
  region: text("region"),
  feeExempt: boolean("fee_exempt").notNull().default(false),
  selectable: boolean("selectable").notNull().default(true),
});

export type Role = "student" | "officer" | "admin" | "auditor";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  authUserId: text("auth_user_id").notNull().unique(),
  email: citext("email").notNull().unique(),
  role: text("role").$type<Role>().notNull(),
  name: text("name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const students = pgTable("students", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").unique().references(() => users.id),
  studentNumber: text("student_number").notNull().unique(),
  fullName: text("full_name").notNull(),
  email: citext("email").notNull().unique(),
  phone: text("phone"),
  faculty: text("faculty"),
  programme: text("programme"),
  yearOfStudy: integer("year_of_study"),
  intake: text("intake"),
  isContinuing: boolean("is_continuing").notNull().default(false),
  nationalityCode: char("nationality_code", { length: 2 }).notNull().references(() => countries.code),
  passportNumber: text("passport_number"),
  passportExpiry: date("passport_expiry"),
  verification: text("verification").$type<"pending" | "verified">().notNull().default("pending"),
  isActive: boolean("is_active").notNull().default(true),
  leftOn: date("left_on"),
  purgeAfter: date("purge_after"),
  consentAt: ts("consent_at"),
  photoKey: text("photo_key"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const passRecords = pgTable("pass_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  passType: text("pass_type").notNull().default("student_pass"),
  issueDate: date("issue_date"),
  expiryDate: date("expiry_date").notNull(),
  durationMonths: integer("duration_months"),
  feeStatus: text("fee_status").$type<"unpaid" | "paid" | "exempt">().notNull().default("unpaid"),
  feePaidOn: date("fee_paid_on"),
  expiryVerified: boolean("expiry_verified").notNull().default(false),
  verifiedBy: uuid("verified_by").references(() => users.id),
  verifiedAt: ts("verified_at"),
  isCurrent: boolean("is_current").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export type CaseStatus = "documents_pending" | "under_review" | "ready" | "submitted" | "renewed" | "closed";

export const renewalCases = pgTable("renewal_cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  fromPassId: uuid("from_pass_id").references(() => passRecords.id),
  status: text("status").$type<CaseStatus>().notNull().default("documents_pending"),
  submittedOn: date("submitted_on"),
  newPassId: uuid("new_pass_id").references(() => passRecords.id),
  openedAt: ts("opened_at").notNull().defaultNow(),
  closedAt: ts("closed_at"),
});

export const documentTypes = pgTable("document_types", {
  code: text("code").primaryKey(),
  label: text("label").notNull(),
  hint: text("hint"),
  pages: integer("pages").notNull().default(1),
  appliesTo: text("applies_to").$type<"all" | "continuing" | "new">().notNull().default("all"),
  sortOrder: integer("sort_order").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export type DocumentStatus = "uploaded" | "approved" | "rejected" | "superseded";

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  caseId: uuid("case_id").references(() => renewalCases.id),
  docType: text("doc_type").notNull().references(() => documentTypes.code),
  page: integer("page").notNull().default(1),
  version: integer("version").notNull().default(1),
  storageKey: text("storage_key").notNull().unique(),
  sizeBytes: integer("size_bytes").notNull(),
  width: integer("width"),
  height: integer("height"),
  sha256: char("sha256", { length: 64 }).notNull(),
  status: text("status").$type<DocumentStatus>().notNull().default("uploaded"),
  rejectReasons: text("reject_reasons").array(),
  rejectNote: text("reject_note"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: ts("reviewed_at"),
  uploadedAt: ts("uploaded_at").notNull().defaultNow(),
});

export const remindersLog = pgTable("reminders_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  passId: uuid("pass_id").notNull().references(() => passRecords.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  period: integer("period").notNull().default(0),
  channel: text("channel").notNull().default("email"),
  outboxId: uuid("outbox_id"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const emailOutbox = pgTable("email_outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  toEmail: citext("to_email").notNull(),
  template: text("template").notNull(),
  data: jsonb("data").notNull(),
  priority: integer("priority").notNull(),
  status: text("status").$type<"queued" | "sent" | "failed">().notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  notBefore: ts("not_before").notNull().defaultNow(),
  sentAt: ts("sent_at"),
  providerId: text("provider_id"),
  lastError: text("last_error"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const notes = pgTable("notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  actorId: uuid("actor_id").references(() => users.id),
  action: text("action").notNull(),
  entity: text("entity"),
  entityId: uuid("entity_id"),
  meta: jsonb("meta"),
  ip: inet("ip"),
  at: ts("at").notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by"),
  updatedAt: ts("updated_at").default(sql`now()`),
});

export type Validity = "no_record" | "valid" | "watch" | "urgent" | "expired";

export const studentStatus = pgView("student_status", {
  studentId: uuid("student_id").notNull(),
  passId: uuid("pass_id"),
  expiryDate: date("expiry_date"),
  daysLeft: integer("days_left"),
  validity: text("validity").$type<Validity>().notNull(),
  overstayDays: integer("overstay_days").notNull(),
  caseStatus: text("case_status").$type<CaseStatus | "not_started">().notNull(),
  passportWarning: boolean("passport_warning"),
}).existing();

