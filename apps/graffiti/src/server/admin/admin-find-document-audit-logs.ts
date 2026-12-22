import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { parseDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, asc, desc, eq, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { documentAuditLogs } from "../../../db/schema/index";
import { unsafeBuildEnvelopeIdCondition } from "./build-envelope-id-condition";

export type AdminFindDocumentAuditLogsOptions = {
  envelopeId: string;
  recipientId?: number;
  page?: number;
  perPage?: number;
  orderByColumn?: "createdAt" | "type";
  orderByDirection?: "asc" | "desc";
};

/**
 * Any document's audit logs, for admins. Unsafe: it checks no access.
 */
export const adminFindDocumentAuditLogs = async ({
  envelopeId,
  recipientId,
  page = 1,
  perPage = 50,
  orderByColumn = "createdAt",
  orderByDirection = "desc",
}: AdminFindDocumentAuditLogsOptions) => {
  const envelope = await db.query.envelopes.findFirst({
    where: unsafeBuildEnvelopeIdCondition(
      {
        type: "envelopeId",
        id: envelopeId,
      },
      EnvelopeType.DOCUMENT,
    ),
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  const where = and(
    eq(documentAuditLogs.envelopeId, envelope.id),
    recipientId !== undefined
      ? sql`${documentAuditLogs.data} -> 'recipientId' = ${JSON.stringify(recipientId)}::jsonb`
      : undefined,
  );

  const orderColumn = {
    createdAt: documentAuditLogs.createdAt,
    type: documentAuditLogs.type,
  }[orderByColumn];

  const [data, count] = await Promise.all([
    db.query.documentAuditLogs.findMany({
      where,
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: orderByDirection === "asc" ? asc(orderColumn) : desc(orderColumn),
    }),
    db.$count(documentAuditLogs, where),
  ]);

  const parsedData = data.map((auditLog) => parseDocumentAuditLogData(auditLog));

  return {
    data: parsedData,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof parsedData>;
};
