import { API_V2_BETA_URL, API_V2_URL, formatPath } from '@graffiti/lib/constants/app';
import { AppError, genericErrorCodeToTrpcErrorCodeMap } from '@graffiti/lib/errors/app-error';
import { createTrpcContext } from '@graffiti/trpc/server/context';
import { appRouter } from '@graffiti/trpc/server/router';
import { createOpenApiFetchHandler } from '@graffiti/trpc/utils/openapi-fetch-handler';
import { handleTrpcRouterError } from '@graffiti/trpc/utils/trpc-error-handler';
import type { Context } from 'hono';

import type { HonoEnv } from '../router';

type OpenApiTrpcServerHandlerOptions = {
  isBeta: boolean;
};

const isAbsolutePath = (path: string): path is `/${string}` => path.startsWith('/');

export const openApiTrpcServerHandler = async <C extends Context<HonoEnv>>(
  c: C,
  { isBeta }: OpenApiTrpcServerHandlerOptions,
) => {
  const endpoint = formatPath(isBeta ? API_V2_BETA_URL : API_V2_URL);

  if (!isAbsolutePath(endpoint)) {
    throw new Error(`OpenAPI endpoint must start with a slash: ${endpoint}`);
  }

  return createOpenApiFetchHandler<typeof appRouter>({
    endpoint,
    router: appRouter,
    createContext: async () => createTrpcContext({ c, requestSource: 'apiV2' }),
    req: c.req.raw,
    onError: (opts) => handleTrpcRouterError(opts, 'apiV2'),
    // Not sure why we need to do this since we handle it in errorFormatter which runs after this.
    responseMeta: (opts) => {
      if (opts.errors[0]?.cause instanceof AppError) {
        const appError = AppError.parseError(opts.errors[0].cause);

        const httpStatus = genericErrorCodeToTrpcErrorCodeMap[appError.code]?.status ?? 400;

        return {
          status: httpStatus,
        };
      }

      return {};
    },
  });
};
