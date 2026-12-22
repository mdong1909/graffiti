import { db } from "@graffiti/db";
import { envelopes } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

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
