import { db } from '@graffiti/db';
import { documentAuditLogs, documentDatas, envelopeItems } from '@graffiti/db/schema';
import { DOCUMENT_AUDIT_LOG_TYPE } from '@graffiti/lib/types/document-audit-logs';
import type { ApiRequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { createDocumentAuditLogData } from '@graffiti/lib/utils/document-audit-logs';
import { and, eq, notExists } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { reconcileEnvelopeFieldGroups } from '../field/reconcile-envelope-field-groups';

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

export const UNSAFE_deleteEnvelopeItem = async ({
  envelopeId,
  envelopeItemId,
  user,
  apiRequestMetadata,
}: UnsafeDeleteEnvelopeItemOptions) => {
  const result = await db.transaction(async (tx) => {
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
        message: 'Envelope item not found',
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

    return deletedEnvelopeItem;
  });

  await db
    .delete(documentDatas)
    .where(
      and(
        eq(documentDatas.id, result.documentDataId),
        notExists(
          db
            .select({ id: envelopeItems.id })
            .from(envelopeItems)
            .where(eq(envelopeItems.documentDataId, documentDatas.id)),
        ),
      ),
    );
};
