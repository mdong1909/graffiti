import { db } from '@graffiti/db';
import { accounts } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import type { Context } from 'hono';

import { getSession } from './get-session';

export type PartialAccount = {
  id: string;
  userId: number;
  type: string;
  provider: string;
  providerAccountId: string;
  createdAt: Date;
};

export const getAccounts = async (c: Context | Request): Promise<Array<PartialAccount>> => {
  const { user } = await getSession(c);

  return await db
    .select({
      id: accounts.id,
      userId: accounts.userId,
      type: accounts.type,
      provider: accounts.provider,
      providerAccountId: accounts.providerAccountId,
      createdAt: accounts.createdAt,
    })
    .from(accounts)
    .where(eq(accounts.userId, user.id));
};
