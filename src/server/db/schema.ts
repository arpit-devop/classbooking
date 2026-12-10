import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["staff", "instructor", "admin"]);
export const bookingStatus = pgEnum("booking_status", [
  "booked",
  "waitlisted",
  "cancelled",
  "attended",
  "no_show",
]);
export const bookingEventType = pgEnum("booking_event_type", ["created", "status_change", "note"]);
export const colorKey = pgEnum("color_key", ["mint", "peach", "rose", "lilac", "lime"]);

export type Role = (typeof userRole.enumValues)[number];
export type BookingStatus = (typeof bookingStatus.enumValues)[number];
export type ColorKey = (typeof colorKey.enumValues)[number];

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  role: userRole("role").notNull(),
  /** Set when an admin turns the account off. Accounts are never deleted: history names them. */
  deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** Server-side sessions. Only the SHA-256 of the cookie token is stored. */
export const authSessions = pgTable(
  "auth_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("auth_sessions_user_idx").on(t.userId)],
);

/** Recent sign-in attempts, for the limit in login-throttle.ts. Cleared after 15 minutes. */
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: serial("id").primaryKey(),
    /** Hash of address and email. */
    accountKey: text("account_key").notNull(),
    /** Hash of the address alone. */
    addressKey: text("address_key").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("login_attempts_account_idx").on(t.accountKey),
    index("login_attempts_address_idx").on(t.addressKey),
    index("login_attempts_at_idx").on(t.at),
  ],
);

export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const classes = pgTable(
  "classes",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    discipline: text("discipline").notNull(),
    colorKey: colorKey("color_key").notNull().default("mint"),
    defaultDurationMin: integer("default_duration_min").notNull(),
    defaultCapacity: integer("default_capacity").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    check("classes_duration_positive", sql`${t.defaultDurationMin} between 5 and 600`),
    check("classes_capacity_positive", sql`${t.defaultCapacity} between 1 and 500`),
  ],
);

/**
 * One scheduled occurrence of a class. The start is a single timestamptz (an
 * absolute instant); the studio-local date and time are derived from it with
 * STUDIO_TZ for display and for "today"/"this week" maths.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    classId: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    durationMin: integer("duration_min").notNull(),
    capacity: integer("capacity").notNull(),
    roomId: integer("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "restrict" }),
    primaryInstructorId: integer("primary_instructor_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
  },
  (t) => [
    check("sessions_duration_positive", sql`${t.durationMin} between 5 and 600`),
    check("sessions_capacity_positive", sql`${t.capacity} between 1 and 500`),
    index("sessions_starts_at_idx").on(t.startsAt),
    index("sessions_class_idx").on(t.classId),
    index("sessions_primary_instructor_idx").on(t.primaryInstructorId),
    index("sessions_room_idx").on(t.roomId),
  ],
);

export const sessionCoInstructors = pgTable(
  "session_co_instructors",
  {
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    instructorId: integer("instructor_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.sessionId, t.instructorId] }),
    index("session_co_instructors_instructor_idx").on(t.instructorId),
  ],
);

/**
 * What an instructor earns per session, in paise, from a studio-local date on.
 * A raise is a new row, so it never changes the pay for sessions before it.
 */
export const instructorPayRates = pgTable(
  "instructor_pay_rates",
  {
    instructorId: integer("instructor_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    effectiveFrom: date("effective_from").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    setById: integer("set_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.instructorId, t.effectiveFrom] }),
    check("pay_rate_not_negative", sql`${t.amountPaise} >= 0`),
  ],
);

export const members = pgTable(
  "members",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    membershipExpiresOn: date("membership_expires_on").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("members_expires_idx").on(t.membershipExpiresOn)],
);

export const bookings = pgTable(
  "bookings",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "restrict" }),
    memberId: integer("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "restrict" }),
    status: bookingStatus("status").notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdById: integer("created_by_id").references(() => users.id),
    /** Random and unguessable: whoever holds the link /b/<token> can see this booking's status. */
    publicToken: uuid("public_token").notNull().defaultRandom().unique(),
  },
  (t) => [
    // A member holds at most one live booking per session; cancelled ones can pile up.
    uniqueIndex("bookings_one_live_per_member_session")
      .on(t.sessionId, t.memberId)
      .where(sql`${t.status} <> 'cancelled'`),
    index("bookings_session_status_idx").on(t.sessionId, t.status, t.createdAt),
    index("bookings_member_idx").on(t.memberId),
    index("bookings_created_at_idx").on(t.createdAt),
  ],
);

/**
 * Append-only booking history. A trigger (see the custom migration) rejects
 * every UPDATE, DELETE and TRUNCATE, so not even staff with SQL access can
 * rewrite it through the app's connection.
 */
export const bookingEvents = pgTable(
  "booking_events",
  {
    id: serial("id").primaryKey(),
    bookingId: integer("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "restrict" }),
    type: bookingEventType("type").notNull(),
    oldStatus: bookingStatus("old_status"),
    newStatus: bookingStatus("new_status"),
    note: text("note"),
    actorUserId: integer("actor_user_id").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [index("booking_events_booking_idx").on(t.bookingId, t.createdAt)],
);

/**
 * A dismissal is tied to the expiry date it was dismissed for. Once staff set a
 * new expiry date, the old row no longer matches and the alert can come back.
 */
export const memberAlertDismissals = pgTable(
  "member_alert_dismissals",
  {
    memberId: integer("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    dismissedForExpiry: date("dismissed_for_expiry").notNull(),
    dismissedById: integer("dismissed_by_id")
      .notNull()
      .references(() => users.id),
    dismissedAt: timestamp("dismissed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.memberId, t.dismissedForExpiry] })],
);
