import type { SQL } from 'drizzle-orm';
import { and, desc, eq, exists, ilike, inArray, or } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { envelopes, recipients } from '@graffiti/db/schema';

import { MAX_POSTGRES_INT } from '../../constants/app';
import type { FindResultResponse } from '../../types/search-params';

export interface AdminFindDocumentsOptions {
  query?: string;
  page?: number;
  perPage?: number;
}

/**
 * IDs are Postgres int4 columns: values above the range can never be valid
 * IDs and would make the query throw on overflow, so the schema rejects them.
 */
const ZPositiveIntegerSchema = z.coerce.number().int().positive().max(MAX_POSTGRES_INT);

const emptyResponse = {
  data: [],
  count: 0,
  currentPage: 1,
  perPage: 10,
  totalPages: 0,
};

export const adminFindDocuments = async ({ query, page = 1, perPage = 10 }: AdminFindDocumentsOptions) => {
  let termFilters: SQL | undefined = query ? ilike(envelopes.title, `%${query}%`) : undefined;

  if (query?.startsWith('user:')) {
    const parsedUserId = ZPositiveIntegerSchema.safeParse(query.slice('user:'.length));

    if (parsedUserId.success) {
      termFilters = eq(envelopes.userId, parsedUserId.data);
    } else {
      return emptyResponse;
    }
  }

  if (query?.startsWith('team:')) {
    const parsedTeamId = ZPositiveIntegerSchema.safeParse(query.slice('team:'.length));

    if (parsedTeamId.success) {
      termFilters = eq(envelopes.teamId, parsedTeamId.data);
    } else {
      return emptyResponse;
    }
  }

  if (query?.startsWith('recipient:')) {
    const recipientQuery = query.slice('recipient:'.length).trim();

    if (recipientQuery.length === 0) {
      return emptyResponse;
    }

    // Bare numeric values are exact recipient ID lookups, consistent with the
    // user: and team: prefixes. Oversized numbers cannot be IDs and fall back
    // to the text search, mirroring the admin global search.
    const parsedRecipientId = ZPositiveIntegerSchema.safeParse(recipientQuery);

    if (/^\d+$/.test(recipientQuery) && parsedRecipientId.success) {
      termFilters = exists(
        db
          .select({ id: recipients.id })
          .from(recipients)
          .where(and(eq(recipients.envelopeId, envelopes.id), eq(recipients.id, parsedRecipientId.data))),
      );
    } else {
      termFilters = exists(
        db
          .select({ id: recipients.id })
          .from(recipients)
          .where(
            and(
              eq(recipients.envelopeId, envelopes.id),
              or(ilike(recipients.email, `%${recipientQuery}%`), ilike(recipients.name, `%${recipientQuery}%`)),
            ),
          ),
      );
    }
  }

  if (query?.startsWith('envelope_')) {
    termFilters = eq(envelopes.id, query);
  }

  if (query?.startsWith('document_')) {
    termFilters = eq(envelopes.secondaryId, query);
  }

  if (query) {
    const isQueryAnInteger = !Number.isNaN(Number.parseInt(query));

    if (isQueryAnInteger) {
      termFilters = eq(envelopes.secondaryId, `document_${query}`);
    }
  }

  const where = and(eq(envelopes.type, EnvelopeType.DOCUMENT), termFilters);

  const [pageIds, count] = await Promise.all([
    db
      .select({ id: envelopes.id })
      .from(envelopes)
      .where(where)
      .orderBy(desc(envelopes.createdAt), desc(envelopes.id))
      .limit(perPage)
      .offset(Math.max(page - 1, 0) * perPage),
    db.$count(envelopes, where),
  ]);

  const rows = await db.query.envelopes.findMany({
    where: inArray(
      envelopes.id,
      pageIds.map(({ id }) => id),
    ),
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
  });

  const rowsById = new Map(rows.map((row) => [row.id, row]));

  const data = pageIds.flatMap(({ id }) => {
    const row = rowsById.get(id);

    return row ? [row] : [];
  });

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<typeof data>;
};
