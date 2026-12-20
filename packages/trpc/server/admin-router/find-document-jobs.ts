import { and, desc, eq, sql } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { backgroundJobs } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { unsafeBuildEnvelopeIdCondition } from '@graffiti/lib/server-only/admin/build-envelope-id-condition';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import { mapSecondaryIdToDocumentId } from '@graffiti/lib/utils/envelope';

import { adminProcedure } from '../trpc';
import { ZFindDocumentJobsRequestSchema, ZFindDocumentJobsResponseSchema } from './find-document-jobs.types';

export const findDocumentJobsRoute = adminProcedure
  .input(ZFindDocumentJobsRequestSchema)
  .output(ZFindDocumentJobsResponseSchema)
  .query(async ({ input }) => {
    const { envelopeId, page = 1, perPage = 5 } = input;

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
      eq(backgroundJobs.jobId, 'internal.seal-document'),
      sql`${backgroundJobs.payload} -> 'documentId' = ${JSON.stringify(mapSecondaryIdToDocumentId(envelope.secondaryId))}::jsonb`,
    );

    const [data, count] = await Promise.all([
      db.query.backgroundJobs.findMany({
        where,
        offset: Math.max(page - 1, 0) * perPage,
        limit: perPage,
        orderBy: desc(backgroundJobs.submittedAt),
      }),
      db.$count(backgroundJobs, where),
    ]);

    return {
      data,
      count,
      currentPage: Math.max(page, 1),
      perPage,
      totalPages: Math.ceil(count / perPage),
    } satisfies FindResultResponse<typeof data>;
  });
