import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import type { SQL } from "drizzle-orm";
import { and, eq, isNull, sql } from "drizzle-orm";

import type { Tx } from "../../../../db/client";
import { envelopes, recipients, estateMembers, users } from "../../../../db/schema/index";

/**
 * Stores the account of every recipient the condition matches who has not acted yet and whose email is a member's.
 * Run it wherever a recipient's email is written and when someone joins. `findSigner` finds the same account by email
 * without it. Storing it keeps the contract with that person when their email changes.
 */
export const linkRecipientsToAccounts = async (tx: Tx, condition: SQL) => {
  await tx
    .update(recipients)
    .set({
      userId: sql`${users.id}`,
    })
    .from(envelopes)
    .innerJoin(estateMembers, eq(estateMembers.estateId, envelopes.estateId))
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(
      and(
        condition,
        eq(envelopes.id, recipients.envelopeId),
        isNull(recipients.userId),
        // A contractor signs for their vendor, with the emailed link.
        isNull(estateMembers.vendorId),
        eq(recipients.signingStatus, SigningStatus.NOT_SIGNED),
        eq(sql`lower(${users.email})`, sql`lower(btrim(${recipients.email}))`),
      ),
    );
};

/**
 * What to write to `userId` when a recipient's email is written: nothing when it is the same address, so the link
 * stays, and otherwise null, for `linkRecipientsToAccounts` to fill in.
 */
export const getLinkAfterEmailChange = (
  recipient: Pick<Recipient, "email" | "userId">,
  newEmail: string,
) =>
  recipient.email.trim().toLowerCase() === newEmail.trim().toLowerCase() ? recipient.userId : null;
