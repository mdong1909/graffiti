import type { SessionUser } from '@graffiti/auth/server/lib/session/session';
import { getOptionalSession } from '@graffiti/auth/server/lib/utils/get-session';
import type { Session } from '@graffiti/db/types';
import type { RootApiLog } from '@graffiti/lib/types/api-logs';
import type { ApiRequestMetadata, RequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { alphaid } from '@graffiti/lib/universal/id';
import { logger } from '@graffiti/lib/utils/logger';
import type { Context } from 'hono';
import type { Logger } from 'pino';
import { z } from 'zod';

// The part of the host app's Hono env this context reads, declared here so the package doesn't
// import the app (the same reason `HonoCscEnv` exists in `packages/ee`).
export type TrpcHonoEnv = {
  Variables: {
    context: {
      requestMetadata: RequestMetadata;
    };
  };
};

type CreateTrpcContextOptions = {
  c: Context<TrpcHonoEnv>;
  requestSource: 'app';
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
