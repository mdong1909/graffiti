import { db } from '@graffiti/db';
import { DocumentStatus, EnvelopeType, RecipientRole } from '@graffiti/db/enums';
import { envelopes, recipients, users } from '@graffiti/db/schema';
import type { Envelope } from '@graffiti/db/types';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import { mapEnvelopesToDocumentMany } from '@graffiti/lib/utils/document';
import { and, asc, desc, eq, ilike, inArray, isNull, ne, notInArray } from 'drizzle-orm';

import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { authenticatedProcedure } from '../trpc';
import { ZFindInboxRequestSchema, ZFindInboxResponseSchema } from './find-inbox.types';
import type { TInboxStatus } from './find-inbox.types';

export const findInboxRoute = authenticatedProcedure
  .input(ZFindInboxRequestSchema)
  .output(ZFindInboxResponseSchema)
  .query(async ({ input, ctx }) => {
    const { page, perPage, query, status } = input;

    const userId = ctx.user.id;

    const envelopes = await findInbox({
      userId,
      page,
      perPage,
      query,
      status,
    });

    return {
      ...envelopes,
      data: envelopes.data.map(mapEnvelopesToDocumentMany),
    };
  });

export type FindInboxOptions = {
  userId: number;
  page?: number;
  perPage?: number;
  /**
   * Case insensitive search against the document title.
   */
  query?: string;

  /**
   * Restrict results to a single status. When omitted, every status except draft and
   * cancelled is returned, since cancelled documents need no action from the recipient.
   */
  status?: TInboxStatus;
  orderBy?: {
    column: keyof Omit<Envelope, 'envelope'>;
    direction: 'asc' | 'desc';
  };
};

export const findInbox = async ({ userId, page = 1, perPage = 10, query = '', status, orderBy }: FindInboxOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      email: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User not found',
    });
  }

  const orderByColumn = orderBy?.column ?? 'createdAt';
  const orderByDirection = orderBy?.direction ?? 'desc';
  const searchQuery = query.trim();

  const whereClause = and(
    eq(envelopes.type, EnvelopeType.DOCUMENT),
    status
      ? eq(envelopes.status, status)
      : notInArray(envelopes.status, [DocumentStatus.DRAFT, DocumentStatus.CANCELLED]),
    isNull(envelopes.deletedAt),
    inArray(
      envelopes.id,
      db
        .select({ envelopeId: recipients.envelopeId })
        .from(recipients)
        .where(and(eq(recipients.email, user.email), ne(recipients.role, RecipientRole.CC))),
    ),
    // Prisma's `contains` matches the term literally, so the LIKE wildcards are escaped.
    searchQuery.length > 0
      ? ilike(envelopes.title, `%${searchQuery.replaceAll(/[\\%_]/g, String.raw`\$&`)}%`)
      : undefined,
  );

  const orderColumn = envelopes[orderByColumn];

  const [data, count] = await Promise.all([
    db.query.envelopes.findMany({
      where: whereClause,
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: orderByDirection === 'asc' ? asc(orderColumn) : desc(orderColumn),
      with: {
        user: {
          columns: {
            id: true,
            name: true,
            email: true,
          },
        },
        recipients: true,
        team: {
          columns: {
            id: true,
            url: true,
          },
        },
        envelopeItems: {
          columns: {
            id: true,
            envelopeId: true,
            title: true,
            order: true,
          },
        },
      },
    }),
    db.$count(envelopes, whereClause),
  ]);

  // Not using the maskRecipientTokensForDocument helper here because it needs a
  // rework due to recipients vs Recipient.
  const maskedData = data.map((document) => ({
    ...document,
    recipients: document.recipients.map((recipient) => ({
      ...recipient,
      token: recipient.email === user.email ? recipient.token : '',
    })),
  }));

  return {
    data: maskedData,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};
