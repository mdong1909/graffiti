import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import type { Tx } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";

/** The id of the draft request a file is in, which is one at most. */
export const findDraftOfFile = async (fileId: string): Promise<string | undefined> => {
  const [draft] = await db
    .select({
      envelopeId: envelopes.id,
    })
    .from(envelopeItems)
    .innerJoin(envelopes, eq(envelopes.id, envelopeItems.envelopeId))
    .where(and(eq(envelopeItems.fileId, fileId), eq(envelopes.status, DocumentStatus.DRAFT)))
    .limit(1);

  return draft?.envelopeId;
};

/** Whether a file is or was in a request, whatever came of it. */
export const isFileInRequest = async (tx: Tx, fileId: string) => {
  const items = await tx
    .select({
      id: envelopeItems.id,
    })
    .from(envelopeItems)
    .where(eq(envelopeItems.fileId, fileId))
    .limit(1);

  return items.length > 0;
};

/**
 * Deletes a draft request whose file is going. It locks the envelope, so it must be the first statement of the
 * transaction. It gives the id of the file's working copy, to discard after the commit.
 */
export const deleteDraftOfFile = async (tx: Tx, envelopeId: string) => {
  await lockDraftEnvelope(tx, envelopeId);

  const [item] = await tx
    .delete(envelopeItems)
    .where(eq(envelopeItems.envelopeId, envelopeId))
    .returning({
      documentDataId: envelopeItems.documentDataId,
    });

  await tx.delete(envelopes).where(eq(envelopes.id, envelopeId));

  return item?.documentDataId;
};
