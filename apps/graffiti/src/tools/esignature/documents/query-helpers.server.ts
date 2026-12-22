import { RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { SQL } from "drizzle-orm";
import { and, eq, exists, isNotNull, lte, ne } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients, users } from "../../../../db/schema/index";

/**
 * Reusable EXISTS subquery: checks that the envelope has at least one recipient whose
 * signing link has expired — `expiresAt` in the past, still unsigned, and not a CC.
 *
 * This is the single source of truth for the "expired recipient" predicate used by
 * `findDocuments`, `findEnvelopes`, and `getStats`. It must stay in sync with
 * `isRecipientExpired` (packages/shared/src/utils/recipients.ts).
 */
export const hasExpiredRecipient = () =>
  exists(
    db
      .select({ id: recipients.id })
      .from(recipients)
      .where(
        and(
          eq(recipients.envelopeId, envelopes.id),
          isNotNull(recipients.expiresAt),
          lte(recipients.expiresAt, new Date()),
          eq(recipients.signingStatus, SigningStatus.NOT_SIGNED),
          ne(recipients.role, RecipientRole.CC),
        ),
      ),
  );

/**
 * Reusable EXISTS subquery: checks that a Recipient row exists for the given
 * envelope with the given email, plus optional extra conditions.
 */
export const recipientExists = (email: string, extra?: SQL) =>
  exists(
    db
      .select({ id: recipients.id })
      .from(recipients)
      .where(and(eq(recipients.envelopeId, envelopes.id), eq(recipients.email, email), extra)),
  );

/**
 * Reusable EXISTS subquery: checks that the envelope's sender (User) has the given email.
 */
export const senderEmailIs = (email: string) =>
  exists(
    db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, envelopes.userId), eq(users.email, email))),
  );
