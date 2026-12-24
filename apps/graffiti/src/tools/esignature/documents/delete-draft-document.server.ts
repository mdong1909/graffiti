import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";
import { discardWorkingCopies } from "./working-copies.server";

/**
 * The only way a document is deleted, for every role. A sent one is cancelled instead and stays on record.
 */
export const deleteDraftDocument = async (envelopeId: string) => {
  const documentDataIds = await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, envelopeId);

    const items = await tx
      .select({
        documentDataId: envelopeItems.documentDataId,
      })
      .from(envelopeItems)
      .where(eq(envelopeItems.envelopeId, envelopeId));

    const [deleted] = await tx.delete(envelopes).where(eq(envelopes.id, envelopeId)).returning({
      id: envelopes.id,
    });

    if (!deleted) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document not found",
      });
    }

    return items.map(({ documentDataId }) => documentDataId);
  });

  await discardWorkingCopies(documentDataIds);
};
