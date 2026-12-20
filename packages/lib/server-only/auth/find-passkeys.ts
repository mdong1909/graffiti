import { db } from '@graffiti/db';
import { passkeys } from '@graffiti/db/schema';
import type { Passkey } from '@graffiti/db/types';
import { and, count, eq, ilike, sql } from 'drizzle-orm';

import type { FindResultResponse } from '../../types/search-params';

export interface FindPasskeysOptions {
  userId: number;
  query?: string;
  page?: number;
  perPage?: number;
  orderBy?: {
    column: keyof Passkey;
    direction: 'asc' | 'desc';
    nulls?: 'first' | 'last';
  };
}

export const findPasskeys = async ({ userId, query = '', page = 1, perPage = 10, orderBy }: FindPasskeysOptions) => {
  const orderByColumn = orderBy?.column ?? 'lastUsedAt';
  const orderByDirection = orderBy?.direction ?? 'desc';
  const orderByNulls = orderBy?.nulls ?? 'last';

  const escapedQuery = query.replaceAll(/[\\%_]/g, (char) => `\\${char}`);

  const whereClause = and(
    eq(passkeys.userId, userId),
    query.length > 0 ? ilike(passkeys.name, `%${escapedQuery}%`) : undefined,
  );

  const [data, [{ total }]] = await Promise.all([
    db
      .select({
        id: passkeys.id,
        userId: passkeys.userId,
        name: passkeys.name,
        createdAt: passkeys.createdAt,
        updatedAt: passkeys.updatedAt,
        lastUsedAt: passkeys.lastUsedAt,
        counter: passkeys.counter,
        credentialDeviceType: passkeys.credentialDeviceType,
        credentialBackedUp: passkeys.credentialBackedUp,
        transports: passkeys.transports,
      })
      .from(passkeys)
      .where(whereClause)
      .orderBy(sql`${passkeys[orderByColumn]} ${sql.raw(orderByDirection)} nulls ${sql.raw(orderByNulls)}`)
      .limit(perPage)
      .offset(Math.max(page - 1, 0) * perPage),
    db
      .select({
        total: count(),
      })
      .from(passkeys)
      .where(whereClause),
  ]);

  // Prisma returned bigint here and the tRPC response schema still expects it.
  const dataWithBigintCounter = data.map((passkey) => ({ ...passkey, counter: BigInt(passkey.counter) }));

  return {
    data: dataWithBigintCounter,
    count: total,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(total / perPage),
  } satisfies FindResultResponse<typeof dataWithBigintCounter>;
};
