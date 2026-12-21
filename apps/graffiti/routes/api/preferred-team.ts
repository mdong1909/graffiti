import { ZTeamUrlSchema } from '@graffiti/trpc/server/team-router/schema';
import { defineHandler } from 'void';

import { serializePreferredTeamCookie } from '../../src/server/cookies';

/**
 * Sets the preferred team cookie.
 */
export const POST = defineHandler(async (c) => {
  const formData = await c.req.formData().catch(() => null);
  const teamUrl = ZTeamUrlSchema.safeParse(formData?.get('teamUrl'));

  if (!teamUrl.success) {
    return c.text('Invalid team url', 400);
  }

  c.header('Set-Cookie', serializePreferredTeamCookie(teamUrl.data));

  return c.text('OK');
});
