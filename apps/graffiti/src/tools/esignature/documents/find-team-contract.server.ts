import { and, desc, eq } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";

/** The last request for signatures on one of the team's files, or undefined when it has none. */
export const findLastContract = async (teamId: number, fileId: string) =>
  await findContract(teamId, eq(envelopeItems.fileId, fileId));

/** One of the team's contracts, with the file it is about. */
export const findContractById = async (teamId: number, envelopeId: string) =>
  await findContract(teamId, eq(envelopes.id, envelopeId));

const findContract = async (teamId: number, which: SQL) => {
  const [contract] = await db
    .select({
      envelopeId: envelopes.id,
      fileId: envelopeItems.fileId,
    })
    .from(envelopes)
    .innerJoin(envelopeItems, eq(envelopeItems.envelopeId, envelopes.id))
    .where(and(eq(envelopes.teamId, teamId), which))
    .orderBy(desc(envelopes.createdAt), desc(envelopes.id))
    .limit(1);

  return contract as typeof contract | undefined;
};
