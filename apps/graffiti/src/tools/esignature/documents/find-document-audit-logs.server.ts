import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { DocumentAuditLog } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { parseDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import type { SQL } from "drizzle-orm";
import { and, asc, desc, eq, gt, gte, inArray, lt, lte, or, sql } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";

export interface FindDocumentAuditLogsOptions {
  userId: number;
  teamId: number;
  envelopeId: string;
  page?: number;
  perPage?: number;
  orderBy?: {
    column: keyof DocumentAuditLog;
    direction: "asc" | "desc";
  };
  cursor?: string;
  filterForRecentActivity?: boolean;
}

export const findDocumentAuditLogs = async ({
  userId,
  teamId,
  envelopeId,
  page = 1,
  perPage = 30,
  orderBy,
  cursor,
  filterForRecentActivity,
}: FindDocumentAuditLogsOptions) => {
  const orderByColumn = orderBy?.column ?? "createdAt";
  const orderByDirection = orderBy?.direction ?? "desc";

  const { envelopeWhere } = await getEnvelopeWhere({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    type: EnvelopeType.DOCUMENT,
    userId,
    teamId,
    permission: "esignature.view",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const whereClause = and(
    eq(documentAuditLogs.envelopeId, envelope.id),
    // Filter events down to what we consider recent activity.
    filterForRecentActivity
      ? or(
          inArray(documentAuditLogs.type, [
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED,
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CREATED,
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_DELETED,
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED,
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED,
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT,
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_MOVED_TO_TEAM,
            DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENDER_CHANGED,
            DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_REPLACED,
          ]),
          and(
            eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT),
            sql`${documentAuditLogs.data} #> '{isResending}' = 'true'::jsonb`,
          ),
        )
      : undefined,
  );

  const orderColumn = documentAuditLogs[orderByColumn];
  const isDescending = orderByDirection === "desc";

  // Start at the cursor row (inclusive), keeping the id as a tie-breaker so the order is stable.
  let cursorWhere: SQL | undefined;

  if (cursor) {
    const cursorRow = await db.query.documentAuditLogs.findFirst({
      where: eq(documentAuditLogs.id, cursor),
    });

    if (cursorRow) {
      const cursorValue = cursorRow[orderByColumn];

      cursorWhere = or(
        isDescending ? lt(orderColumn, cursorValue) : gt(orderColumn, cursorValue),
        and(
          eq(orderColumn, cursorValue),
          isDescending
            ? lte(documentAuditLogs.id, cursorRow.id)
            : gte(documentAuditLogs.id, cursorRow.id),
        ),
      );
    }
  }

  const [data, count] = await Promise.all([
    db.query.documentAuditLogs.findMany({
      where: and(whereClause, cursorWhere),
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage + 1,
      orderBy: [
        isDescending ? desc(orderColumn) : asc(orderColumn),
        isDescending ? desc(documentAuditLogs.id) : asc(documentAuditLogs.id),
      ],
    }),
    db.$count(documentAuditLogs, whereClause),
  ]);

  let nextCursor: string | undefined;

  const parsedData = data.map((auditLog) => parseDocumentAuditLogData(auditLog));

  if (parsedData.length > perPage) {
    const nextItem = parsedData.pop();
    nextCursor = nextItem?.id;
  }

  return {
    data: parsedData,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
    nextCursor,
  } satisfies FindResultResponse<typeof parsedData> & { nextCursor?: string };
};
