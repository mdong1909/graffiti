import { defineMiddleware } from 'void';
import { logger } from 'void/log';

import { isAllowedSameSite } from '../src/server/same-site';

// Refuses another site's page before any cookie-authenticated API route acts for the signed-in user.
export default defineMiddleware(async (c, next) => {
  const url = new URL(c.req.url);
  const origin = c.req.header('origin');

  const isAllowed = isAllowedSameSite({
    method: c.req.method,
    path: url.pathname,
    origin,
    appOrigin: url.origin,
  });

  if (!isAllowed) {
    logger.warn('Refused a cross-site request', {
      event: 'same_site.origin_rejected',
      method: c.req.method,
      path: url.pathname,
      origin: origin ?? null,
    });

    return c.json(
      {
        message: 'Forbidden',
        statusCode: 403,
      },
      403,
    );
  }

  await next();
});
