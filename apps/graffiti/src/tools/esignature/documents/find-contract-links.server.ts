import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";
import { formatFilePath } from "../../files/paths";

/** Where each contract opens, by id: on its file. A deleted one has nowhere. */
export const findContractLinks = async (teamId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, string>();
  }

  const rows = await db
    .select({
      id: envelopes.id,
      fileId: envelopeItems.fileId,
    })
    .from(envelopes)
    .innerJoin(envelopeItems, eq(envelopeItems.envelopeId, envelopes.id))
    .where(
      and(
        eq(envelopes.teamId, teamId),
        inArray(envelopes.id, [...ids]),
        isNull(envelopes.deletedAt),
      ),
    );

  return new Map(rows.map(({ id, fileId }) => [id, formatFilePath(fileId)]));
};
