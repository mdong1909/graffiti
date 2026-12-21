import { AppError, genericErrorCodeToTrpcErrorCodeMap } from '@graffiti/lib/errors/app-error';
import { assertUserNotDisabled } from '@graffiti/lib/server-only/user/assert-user-not-disabled';
import type { TrpcApiLog } from '@graffiti/lib/types/api-logs';
import type { ApiRequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { alphaid } from '@graffiti/lib/universal/id';
import { initTRPC, TRPCError } from '@trpc/server';

import { dataTransformer } from '../utils/data-transformer';
import type { TrpcContext } from './context';

const t = initTRPC.context<TrpcContext>().create({
  transformer: dataTransformer,
  errorFormatter(opts) {
    const { shape, error, ctx } = opts;

    const originalError = error.cause;

    if (!(originalError instanceof AppError)) {
      return shape;
    }

    if (originalError.headers && ctx) {
      for (const [headerKey, headerValue] of Object.entries(originalError.headers)) {
        ctx.resHeaders.append(headerKey, headerValue);
      }
    }

    // Default unknown errors to 400, since if you're throwing an AppError it is expected
    // that you already know what you're doing.
    return {
      ...shape,
      data: {
        ...shape.data,
        appError: AppError.toJSON(originalError),
        code: originalError.code,
        httpStatus: originalError.statusCode ?? genericErrorCodeToTrpcErrorCodeMap[originalError.code]?.status ?? 400,
      },
    };
  },
});

/**
 * Middlewares
 */
const authenticatedMiddleware = t.middleware(async ({ ctx, next, path }) => {
  // Auth-independent log bindings. `auth` is set per-branch below since it
  // depends on which auth path was taken; `ctx.metadata.auth` here is still
  // `null` (the resolved value is set in the `next()` call below).
  const baseLogAttributes: TrpcApiLog = {
    path,
    auth: null,
    source: ctx.metadata.source,
    trpcMiddleware: 'authenticated',
    unverifiedTeamId: ctx.teamId,
  };

  if (!ctx.session) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'Invalid session.',
    });
  }

  // Reject session requests from a disabled account. The session may still be
  // valid (sessions aren't invalidated by `disableUser`), so we gate every
  // authenticated TRPC call here.
  assertUserNotDisabled(ctx.user);

  // Recreate the logger with a sub request ID to differentiate between batched
  // requests, as well as identifying attributes so every subsequent log line
  // (including errors) inherits them.
  const trpcSessionLogger = ctx.logger.child({
    ...baseLogAttributes,
    auth: 'session',
    nonBatchedRequestId: alphaid(),
    userId: ctx.user.id,
  } satisfies TrpcApiLog);

  trpcSessionLogger.info({
    position: 'trpcProcedure',
  });

  return await next({
    ctx: {
      ...ctx,
      teamId: ctx.teamId || -1,
      logger: trpcSessionLogger,
      user: ctx.user,
      session: ctx.session,
      metadata: {
        ...ctx.metadata,
        auditUser: {
          id: ctx.user.id,
          name: ctx.user.name,
          email: ctx.user.email,
        },
        auth: 'session',
      } satisfies ApiRequestMetadata,
    },
  });
});

/**
 * Routers and Procedures
 */
export const router = t.router;
export const authenticatedProcedure = t.procedure.use(authenticatedMiddleware);
