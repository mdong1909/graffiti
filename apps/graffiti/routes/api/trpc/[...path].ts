import { apiTrpcRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { createTrpcContext } from '@graffiti/trpc/server/context';
import { appRouter } from '@graffiti/trpc/server/router';
import { handleTrpcRouterError } from '@graffiti/trpc/utils/trpc-error-handler';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { defineHandler } from 'void';
import { getAuth, getSession } from 'void/auth';

import { rateLimitMiddleware } from '../../../src/server/rate-limit';
import { getRequestInfo } from '../../../src/server/request-state';
import { toSessionState } from '../../../src/shared/session-state';

const handler = defineHandler(rateLimitMiddleware(apiTrpcRateLimit), (c) =>
  fetchRequestHandler({
    endpoint: '/api/trpc',
    req: c.req.raw,
    router: appRouter,
    createContext: ({ req, resHeaders }) =>
      createTrpcContext({
        req,
        resHeaders,
        requestMetadata: getRequestInfo().requestMetadata,
        requestSource: 'app',
        sessionState: toSessionState(getSession()),
        auth: {
          requestPasswordReset: async ({ email, redirectTo }) => {
            await getAuth(c).api.requestPasswordReset({
              body: {
                email,
                redirectTo,
              },
            });
          },
        },
      }),
    onError: (opts) => handleTrpcRouterError(opts, 'trpc'),
  }),
);

export const GET = handler;
export const POST = handler;
