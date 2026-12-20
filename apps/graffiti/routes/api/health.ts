import { users } from '@graffiti/db/schema';
import { defineHandler } from 'void';
import { count, db } from 'void/db';

export const GET = defineHandler(async () => {
  const [row] = await db.select({ total: count() }).from(users);

  return { users: row.total };
});
