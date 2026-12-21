import { AppError, genericErrorCodeToTrpcErrorCodeMap } from '@graffiti/lib/errors/app-error';
import { apiAccountRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { assertUserNotDisabled } from '@graffiti/lib/server-only/user/assert-user-not-disabled';
import type { SessionUser } from '@graffiti/lib/types/session-user';
import type { ApiRequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { defineHandler } from 'void';
import type { CloudContext } from 'void';
import { getSession, requireAuth } from 'void/auth';

import { toSessionState } from '../shared/session-state';
import { rateLimitMiddleware } from './rate-limit';
import { getRequestInfo } from './request-state';

type AccountRequest = {
  c: CloudContext;
  viewer: SessionUser;
  /**
   * What the library's writes put in audit logs.
   */
  metadata: ApiRequestMetadata;
};

/**
 * A route that acts on the signed-in user's own account. Signed-out callers get a 401, and a disabled (banned)
 * user is refused as tRPC's `authenticatedProcedure` refused them: their session can outlive `disableUser`. Rate
 * limited per IP as `/api/trpc` was. An
 * `AppError` answers as its JSON with its status, which `readAccountResponse` turns back into the `AppError`.
 */
export const defineAccountHandler = (run: (request: AccountRequest) => Promise<Response>) =>
  defineHandler(rateLimitMiddleware(apiAccountRateLimit), async (c) => {
    requireAuth(c);

    const viewer = toSessionState(getSession())?.user;

    if (!viewer) {
      throw new Error('requireAuth passed without a session');
    }

    try {
      assertUserNotDisabled(viewer);

      return await run({
        c,
        viewer,
        metadata: {
          requestMetadata: getRequestInfo().requestMetadata,
          source: 'app',
          auth: 'session',
          auditUser: {
            id: viewer.id,
            name: viewer.name,
            email: viewer.email,
          },
        },
      });
    } catch (error) {
      if (!(error instanceof AppError)) {
        throw error;
      }

      const status = error.statusCode ?? genericErrorCodeToTrpcErrorCodeMap[error.code]?.status ?? 400;

      return Response.json(AppError.toJSON(error), {
        status,
      });
    }
  });
