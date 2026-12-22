import { db } from "@graffiti/db";
import type { ReadStatus } from "@graffiti/db/enums";
import { DocumentStatus, EnvelopeType, RecipientRole } from "@graffiti/db/enums";
import { envelopes, recipients } from "@graffiti/db/schema";
import { and, count, eq, isNull, ne, notInArray } from "drizzle-orm";

export type GetInboxCountOptions = {
  userEmail: string;
  readStatus?: ReadStatus;
};

/**
 * How many documents sent to `userEmail` can still be acted on, excluding CC copies. Drafts, rejected and
 * cancelled documents are left out: they can never be opened to clear their unread state.
 */
export const getInboxCount = async ({ userEmail, readStatus }: GetInboxCountOptions) => {
  const [result] = await db
    .select({ total: count() })
    .from(recipients)
    .innerJoin(envelopes, eq(envelopes.id, recipients.envelopeId))
    .where(
      and(
        eq(recipients.email, userEmail),
        readStatus ? eq(recipients.readStatus, readStatus) : undefined,
        ne(recipients.role, RecipientRole.CC),
        eq(envelopes.type, EnvelopeType.DOCUMENT),
        notInArray(envelopes.status, [
          DocumentStatus.DRAFT,
          DocumentStatus.REJECTED,
          DocumentStatus.CANCELLED,
        ]),
        isNull(envelopes.deletedAt),
      ),
    );

  return result?.total ?? 0;
};
