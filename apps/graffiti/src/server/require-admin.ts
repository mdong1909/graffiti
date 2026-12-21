import type { SessionState } from '@graffiti/lib/types/session-user';
import { isAdmin } from '@graffiti/lib/utils/is-admin';
import { HTTPException } from 'hono/http-exception';

import { requireSession } from './require-session';

type SessionContext = Parameters<typeof requireSession>[0] & {
  redirect: (location: string) => Response;
};

/**
 * The signed-in admin for an admin page loader. A signed-out visitor goes to `/signin` and a
 * signed-in user without the admin role goes to `/`, as the section middleware does.
 *
 * `middleware/07.sections.ts` already closes `/admin`, but a loader can also be reached on its own
 * by a client navigation, so each one checks again.
 */
export const requireAdmin = (c: SessionContext): SessionState => {
  const state = requireSession(c);

  if (!isAdmin(state.user)) {
    throw new HTTPException(302, { res: c.redirect('/') });
  }

  return state;
};
