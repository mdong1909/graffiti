import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { nanoid } from "nanoid";

import { sessions, users } from "./auth-tables";
import { identityConfirmationMethodEnum, identityConfirmationPurposeEnum } from "./enums";
import { recipients } from "./recipients";

/**
 * Proof that the person at a signed-in session is the account's owner, for one thing: signing as one recipient of
 * one document, or adding a passkey. A `SIGN_IN` row is the sign-in itself, which counts for signing for a few minutes
 * and isn't used up. Any other row starts as a question (a passkey challenge or an emailed code), passes once,
 * and is used once. See `src/server/auth/identity-confirmation.ts`.
 */
export const identityConfirmations = pgTable(
  "IdentityConfirmation",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => nanoid(32)),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    sessionId: integer()
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade", onUpdate: "cascade" }),
    purpose: identityConfirmationPurposeEnum().notNull(),
    recipientId: integer().references(() => recipients.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    // Cleared by the first answer, right or wrong.
    challenge: text(),
    codeHash: text(),
    method: identityConfirmationMethodEnum(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    expiresAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    passedAt: timestamp({ precision: 3, mode: "date" }),
    usedAt: timestamp({ precision: 3, mode: "date" }),
  },
  (t) => [
    index("IdentityConfirmation_userId_sessionId_idx").on(t.userId, t.sessionId),
    index("IdentityConfirmation_sessionId_idx").on(t.sessionId),
    index("IdentityConfirmation_recipientId_idx").on(t.recipientId),
    check(
      "IdentityConfirmation_recipient_check",
      sql`(${t.purpose} = 'SIGN') = (${t.recipientId} IS NOT NULL)`,
    ),
    // Whoever reads the mailbox already holds the signing link, so an emailed code proves nothing more for signing.
    check(
      "IdentityConfirmation_method_check",
      sql`${t.purpose} <> 'SIGN' OR ${t.method} IS DISTINCT FROM 'EMAIL_CODE'`,
    ),
    check(
      "IdentityConfirmation_passed_check",
      sql`(${t.passedAt} IS NULL) = (${t.method} IS NULL) AND (${t.usedAt} IS NULL OR ${t.passedAt} IS NOT NULL)`,
    ),
  ],
);
