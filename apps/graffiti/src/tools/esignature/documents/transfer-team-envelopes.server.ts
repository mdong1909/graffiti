import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";

export type TransferTeamEnvelopesOptions = {
  sourceTeamId: number;
  targetTeamId: number;
};

export const transferTeamEnvelopes = async ({
  sourceTeamId,
  targetTeamId,
}: TransferTeamEnvelopesOptions) => {
  await db
    .update(envelopes)
    .set({
      teamId: targetTeamId,
    })
    .where(eq(envelopes.teamId, sourceTeamId));
};
