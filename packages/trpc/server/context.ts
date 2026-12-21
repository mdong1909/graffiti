import type { AuthServerApi } from '@graffiti/lib/server-only/auth/auth-api';
import type { RootApiLog } from '@graffiti/lib/types/api-logs';
import type { SessionState, SessionSummary, SessionUser } from '@graffiti/lib/types/session-user';
import type { ApiRequestMetadata, RequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { alphaid } from '@graffiti/lib/universal/id';
import { logger } from '@graffiti/lib/utils/logger';
import type { Logger } from '@graffiti/lib/utils/logger';
import { z } from 'zod';

type CreateTrpcContextOptions = {
  req: Request;

  /**
   * The headers of the response the adapter is building, so an error can set some (`Retry-After`).
   */
  resHeaders: Headers;

  requestMetadata: RequestMetadata;
  requestSource: 'app';

  /**
   * The signed-in session, or `null`. The route reads it from `void/auth`, which a package cannot
   * import.
   */
  sessionState: SessionState | null;

  auth: AuthServerApi;
};

export const createTrpcContext = ({
  req,
  resHeaders,
  requestMetadata,
  requestSource,
  sessionState,
  auth,
}: CreateTrpcContextOptions): TrpcContext => {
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

  if (!sessionState) {
    return {
      logger: trpcLogger,
      session: null,
      user: null,
      auth,
      teamId,
      req,
      resHeaders,
      metadata,
    };
  }

  return {
    logger: trpcLogger,
    session: sessionState.session,
    user: sessionState.user,
    auth,
    teamId,
    req,
    resHeaders,
    metadata,
  };
};

export type TrpcContext = (
  | {
      session: null;
      user: null;
    }
  | {
      session: SessionSummary;
      user: SessionUser;
    }
) & {
  auth: AuthServerApi;
  teamId: number | undefined;
  req: Request;
  resHeaders: Headers;
  metadata: ApiRequestMetadata;
  logger: Logger;
};
