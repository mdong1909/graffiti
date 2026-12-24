import { desc, eq, inArray, sql } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";

/** The last request for signatures on each file, by the file's id, and whether any of them was ever sent. A file that was never in one is left out. */
export const findFileEnvelopes = async (fileIds: ReadonlyArray<string>) => {
  const requests = await db
    .selectDistinctOn([envelopeItems.fileId], {
      fileId: envelopeItems.fileId,
      envelopeId: envelopes.id,
      status: envelopes.status,
      wasSent: sql<boolean>`bool_or(${envelopes.status} <> 'DRAFT') over (partition by ${envelopeItems.fileId})`,
    })
    .from(envelopeItems)
    .innerJoin(envelopes, eq(envelopes.id, envelopeItems.envelopeId))
    .where(inArray(envelopeItems.fileId, [...fileIds]))
    .orderBy(envelopeItems.fileId, desc(envelopes.createdAt));

  return new Map(requests.map((request) => [request.fileId, request]));
};
