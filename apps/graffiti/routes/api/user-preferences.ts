import { defineHandler } from 'void';

import { serializeCookie, readUserPreferences } from '../../src/server/cookies';
import { ZUserPreferencesSchema } from '../../src/shared/user-preferences';

export const POST = defineHandler(async (c) => {
  const update = ZUserPreferencesSchema.safeParse(await c.req.json().catch(() => null));

  if (!update.success) {
    return c.text('Invalid preferences', 400);
  }

  const current = readUserPreferences(c.req.header('cookie'));

  c.header(
    'Set-Cookie',
    serializeCookie('user-preferences', JSON.stringify({ ...current, ...update.data }), {
      isSecure: new URL(c.req.url).protocol === 'https:',
    }),
  );

  return c.text('OK');
});
