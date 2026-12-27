import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { SQL } from "drizzle-orm";
import { and, asc, eq, isNotNull, isNull, ne, or, sql } from "drizzle-orm";

import type { Db, Tx } from "../../../../db/client";
import { envelopes, recipients, estateMembers, users } from "../../../../db/schema/index";

export type PendingSignature = {
  envelopeId: string;
  title: string;
  recipientId: number;
  recipientName: string;
};

/**
 * The signatures open contracts still need from people who have, or had, an account, which is who `findSigner` answers
 * `ACCOUNT` for.
 */
export const findPendingSignatures = async (
  client: Db | Tx,
  condition: SQL | undefined,
): Promise<Array<PendingSignature>> =>
  await client
    .select({
      envelopeId: envelopes.id,
      title: envelopes.title,
      recipientId: recipients.id,
      recipientName: sql<string>`coalesce(nullif(${recipients.name}, ''), ${recipients.email})`,
    })
    .from(recipients)
    .innerJoin(envelopes, eq(envelopes.id, recipients.envelopeId))
    .innerJoin(estateMembers, eq(estateMembers.estateId, envelopes.estateId))
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(
      and(
        condition,
        eq(envelopes.status, DocumentStatus.PENDING),
        isNull(envelopes.deletedAt),
        ne(recipients.role, RecipientRole.CC),
        eq(recipients.signingStatus, SigningStatus.NOT_SIGNED),
        or(
          eq(recipients.userId, users.id),
          and(
            isNull(recipients.userId),
            eq(sql`lower(${users.email})`, sql`lower(btrim(${recipients.email}))`),
          ),
        ),
      ),
    )
    .orderBy(asc(envelopes.createdAt), asc(recipients.id));

/**
 * For `findPendingSignatures`: only from people whose account is switched off or whose membership has ended.
 */
export const hasSignerLeft = () => or(eq(users.banned, true), isNotNull(estateMembers.endedAt));
