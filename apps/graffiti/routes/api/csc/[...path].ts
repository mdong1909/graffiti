import { csc } from '@graffiti/lib/server-only/signing/csc/hono';
import type { HonoCscEnv } from '@graffiti/lib/server-only/signing/csc/hono/context';
import { logger } from '@graffiti/lib/utils/logger';
import { Hono } from 'hono';
import { defineHandler } from 'void';

import { getRequestInfo } from '../../../src/server/request-state';

// The CSC sub-app expects the host to set `logger` on every request before it runs, and it matches
// paths relative to its mount point.
const app = new Hono<HonoCscEnv>().basePath('/api/csc');

app.use(async (c, next) => {
  const { requestId, requestMetadata } = getRequestInfo();

  c.set(
    'logger',
    logger.child({
      requestId,
      requestPath: c.req.path,
      ipAddress: requestMetadata.ipAddress,
      userAgent: requestMetadata.userAgent,
    }),
  );

  await next();
});

app.route('/', csc);

const handler = defineHandler((c) => app.fetch(c.req.raw, c.env, c.executionCtx));

export const GET = handler;
export const POST = handler;
