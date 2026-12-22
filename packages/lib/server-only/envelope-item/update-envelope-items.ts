import { db } from "@graffiti/db";
import type { EnvelopeType } from "@graffiti/db/enums";
import { documentAuditLogs, envelopeItems } from "@graffiti/db/schema";
import type { EnvelopeItem } from "@graffiti/db/types";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/lib/types/document-audit-logs";
import type { ApiRequestMetadata } from "@graffiti/lib/universal/extract-request-metadata";
import { createDocumentAuditLogData } from "@graffiti/lib/utils/document-audit-logs";
import { and, eq } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";

type UnsafeUpdateEnvelopeItemsOptions = {
  envelopeId: string;
  envelopeType: EnvelopeType;
  existingEnvelopeItems: Array<Pick<EnvelopeItem, "id" | "title" | "order">>;
  data: Array<{
    envelopeItemId: string;
    order?: number;
    title?: string;
  }>;
  user: {
    name: string | null;
    email: string;
  };
  apiRequestMetadata: ApiRequestMetadata;
};

export const UNSAFE_updateEnvelopeItems = async ({
  envelopeId,
  envelopeType,
  existingEnvelopeItems,
  data,
  user,
  apiRequestMetadata,
}: UnsafeUpdateEnvelopeItemsOptions) => {
  const updatedEnvelopeItems = await Promise.all(
    data.map(async ({ envelopeItemId, order, title }) => {
      const where = and(
        eq(envelopeItems.envelopeId, envelopeId),
        eq(envelopeItems.id, envelopeItemId),
      );

      const returning = {
        id: envelopeItems.id,
        order: envelopeItems.order,
        title: envelopeItems.title,
        envelopeId: envelopeItems.envelopeId,
      };

      const hasChanges = order !== undefined || title !== undefined;

      const [updatedEnvelopeItem] = hasChanges
        ? await db
            .update(envelopeItems)
            .set({
              order,
              title,
            })
            .where(where)
            .returning(returning)
        : await db.select(returning).from(envelopeItems).where(where);

      if (!updatedEnvelopeItem) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "Envelope item not found",
        });
      }

      return updatedEnvelopeItem;
    }),
  );

  // Write audit logs for DOCUMENT type envelopes when changes are detected.
  if (envelopeType === "DOCUMENT") {
    const auditLogs = data.flatMap((item) => {
      const existing = existingEnvelopeItems.find((e) => e.id === item.envelopeItemId);

      if (!existing) {
        return [];
      }

      const changes: Array<{ field: string; from: string; to: string }> = [];

      if (item.title !== undefined && item.title !== existing.title) {
        changes.push({
          field: "title",
          from: existing.title,
          to: item.title,
        });
      }

      if (changes.length === 0) {
        return [];
      }

      return [
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_UPDATED,
          envelopeId,
          data: {
            envelopeItemId: item.envelopeItemId,
            changes,
          },
          user: {
            name: user.name,
            email: user.email,
          },
          requestMetadata: apiRequestMetadata.requestMetadata,
        }),
      ];
    });

    if (auditLogs.length > 0) {
      await db.insert(documentAuditLogs).values(auditLogs);
    }
  }

  return updatedEnvelopeItems;
};
