import { and, asc, desc, eq, sql } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { documentAuditLogs } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { unsafeBuildEnvelopeIdCondition } from '@graffiti/lib/server-only/admin/build-envelope-id-condition';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import { parseDocumentAuditLogData } from '@graffiti/lib/utils/document-audit-logs';

import { adminProcedure } from '../trpc';
import {
  ZFindDocumentAuditLogsRequestSchema,
  ZFindDocumentAuditLogsResponseSchema,
} from './find-document-audit-logs.types';

export const findDocumentAuditLogsRoute = adminProcedure
  .input(ZFindDocumentAuditLogsRequestSchema)
  .output(ZFindDocumentAuditLogsResponseSchema)
  .query(async ({ input }) => {
    const {
      envelopeId,
      recipientId,
      page = 1,
      perPage = 50,
      orderByColumn = 'createdAt',
      orderByDirection = 'desc',
    } = input;

    const envelope = await db.query.envelopes.findFirst({
      where: unsafeBuildEnvelopeIdCondition(
        {
          type: 'envelopeId',
          id: envelopeId,
        },
        EnvelopeType.DOCUMENT,
      ),
    });

    if (!envelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Envelope not found',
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
        orderBy: orderByDirection === 'asc' ? asc(orderColumn) : desc(orderColumn),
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
  });
