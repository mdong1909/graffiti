import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { deletedAccountServiceAccount } from "../../../server/user/service-accounts/deleted-account";

export type OrphanEnvelopesOptions = {
  teamId: number;
};

export const orphanEnvelopes = async ({ teamId }: OrphanEnvelopesOptions) => {
  const serviceAccount = await deletedAccountServiceAccount();

  // Transfer all inflight and completed envelopes to the service account.
  await db
    .update(envelopes)
    .set({
      userId: serviceAccount.id,
      teamId: serviceAccount.ownedTeams[0].id,
      deletedAt: new Date(),
    })
    .where(
      and(
        eq(envelopes.teamId, teamId),
        eq(envelopes.type, EnvelopeType.DOCUMENT),
        inArray(envelopes.status, [
          DocumentStatus.PENDING,
          DocumentStatus.REJECTED,
          DocumentStatus.COMPLETED,
        ]),
        isNull(envelopes.deletedAt),
      ),
    );

  // Transfer any remaining deleted envelopes to the service account.
  await db
    .update(envelopes)
    .set({
      userId: serviceAccount.id,
      teamId: serviceAccount.ownedTeams[0].id,
    })
    .where(
      and(
        eq(envelopes.teamId, teamId),
        eq(envelopes.type, EnvelopeType.DOCUMENT),
        inArray(envelopes.status, [
          DocumentStatus.PENDING,
          DocumentStatus.REJECTED,
          DocumentStatus.COMPLETED,
        ]),
      ),
    );

  // Then delete anything remaining across documents and templates.
  await db.delete(envelopes).where(eq(envelopes.teamId, teamId));
};
