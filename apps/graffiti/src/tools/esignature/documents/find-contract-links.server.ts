import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { formatDocumentPath } from "../paths";

/** Where each contract opens, by id. A deleted one has nowhere. */
export const findContractLinks = async (teamId: number, ids: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      id: envelopes.id,
    })
    .from(envelopes)
    .where(
      and(
        eq(envelopes.teamId, teamId),
        inArray(envelopes.id, [...ids]),
        isNull(envelopes.deletedAt),
      ),
    );

  return new Map(rows.map(({ id }) => [id, formatDocumentPath(id)]));
};
