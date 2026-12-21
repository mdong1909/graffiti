import { limitsHandler } from '@graffiti/ee/server-only/limits/handler';
import { defineHandler } from 'void';
import { getUser } from 'void/auth';

export const GET = defineHandler(async (c) => {
  const user = getUser();

  return limitsHandler(c.req.raw, user ? Number(user.id) : null);
});
