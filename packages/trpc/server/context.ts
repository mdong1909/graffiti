import type { SessionUser } from '@graffiti/auth/server/lib/session/session';
import { getOptionalSession } from '@graffiti/auth/server/lib/utils/get-session';
import type { RootApiLog } from '@graffiti/lib/types/api-logs';
import type { ApiRequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { alphaid } from '@graffiti/lib/universal/id';
import { logger } from '@graffiti/lib/utils/logger';
import type { Session } from '@prisma/client';
// This is a bit nasty. Todo: Extract
import type { HonoEnv } from 'graffiti/server/router';
import type { Context } from 'hono';
import type { Logger } from 'pino';
import { z } from 'zod';

type CreateTrpcContextOptions = {
  c: Context<HonoEnv>;
  requestSource: 'app' | 'apiV1' | 'apiV2';
};

export const createTrpcContext = async ({ c, requestSource }: CreateTrpcContextOptions): Promise<TrpcContext> => {
  const { session, user } = await getOptionalSession(c);

  const req = c.req.raw;
  const res = c.res;

  const requestMetadata = c.get('context').requestMetadata;

  const metadata: ApiRequestMetadata = {
    requestMetadata,
    source: requestSource,
    auth: null,
  };

  const rawTeamId = req.headers.get('x-team-id') || undefined;

  const trpcLogger = logger.child({
    ipAddress: requestMetadata.ipAddress,
    userAgent: requestMetadata.userAgent,
    requestId: alphaid(),
  } satisfies RootApiLog);

  const teamId = z.coerce
    .number()
    .optional()
    .catch(() => undefined)
    .parse(rawTeamId);

  if (!session || !user) {
    return {
      logger: trpcLogger,
      session: null,
      user: null,
      teamId,
      req,
      res,
      metadata,
    };
  }

  return {
    logger: trpcLogger,
    session,
    user,
    teamId,
    req,
    res,
    metadata,
  };
};

export type TrpcContext = (
  | {
      session: null;
      user: null;
    }
  | {
      session: Session;
      user: SessionUser;
    }
) & {
  teamId: number | undefined;
  req: Request;
  res: Response;
  metadata: ApiRequestMetadata;
  logger: Logger;
};
