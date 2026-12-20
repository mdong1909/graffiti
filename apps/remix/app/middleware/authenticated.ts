import { getOptionalSession } from '@documenso/auth/server/lib/utils/get-session';
import { redirect } from 'react-router';
import type { MiddlewareFunction } from 'react-router';

/**
 * Gate for the `_authenticated+` route tree. Lives in middleware rather than the
 * layout loader so it also runs when single fetch requests a subset of loaders
 * via `?_routes=`.
 */
export const authenticatedMiddleware: MiddlewareFunction = async ({ request }, next) => {
  const { session } = await getOptionalSession(request);

  if (!session) {
    throw redirect('/signin');
  }

  return next();
};
