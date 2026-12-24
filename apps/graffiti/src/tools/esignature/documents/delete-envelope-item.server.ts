import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import type { Tx } from "../../../../db/client";
import { documentAuditLogs, envelopeItems } from "../../../../db/schema/index";
import { reconcileEnvelopeFieldGroups } from "../editor/reconcile-envelope-field-groups.server";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";
import { discardWorkingCopies } from "./working-copies.server";

type UnsafeDeleteEnvelopeItemOptions = {
  envelopeId: string;
  envelopeItemId: string;
  user: {
    id: number;
    name: string | null;
    email: string;
  };
  apiRequestMetadata: ApiRequestMetadata;
};

export const UNSAFE_deleteEnvelopeItem = async (options: UnsafeDeleteEnvelopeItemOptions) => {
  const documentDataId = await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, options.envelopeId);

    return await deleteDraftEnvelopeItem(tx, options);
  });

  await discardWorkingCopies([documentDataId]);
};

/**
 * Takes a PDF out of a draft that `tx` has locked, and gives the id of its working copy, to discard after the commit.
 * Its file stays.
 */
export const deleteDraftEnvelopeItem = async (
  tx: Tx,
  { envelopeId, envelopeItemId, user, apiRequestMetadata }: UnsafeDeleteEnvelopeItemOptions,
) => {
  const [deletedEnvelopeItem] = await tx
    .delete(envelopeItems)
    .where(and(eq(envelopeItems.id, envelopeItemId), eq(envelopeItems.envelopeId, envelopeId)))
    .returning({
      id: envelopeItems.id,
      title: envelopeItems.title,
      documentDataId: envelopeItems.documentDataId,
    });

  if (!deletedEnvelopeItem) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope item not found",
    });
  }

  // The item's fields were deleted with it, which can leave the rest of a group with a
  // rule it can no longer satisfy.
  await reconcileEnvelopeFieldGroups({ envelopeId, tx });

  await tx.insert(documentAuditLogs).values(
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_DELETED,
      envelopeId,
      data: {
        envelopeItemId: deletedEnvelopeItem.id,
        envelopeItemTitle: deletedEnvelopeItem.title,
      },
      user: {
        name: user.name,
        email: user.email,
      },
      requestMetadata: apiRequestMetadata.requestMetadata,
    }),
  );

  return deletedEnvelopeItem.documentDataId;
};
