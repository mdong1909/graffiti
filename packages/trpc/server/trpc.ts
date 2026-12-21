import { AppError, genericErrorCodeToTrpcErrorCodeMap } from '@graffiti/lib/errors/app-error';
import { initTRPC } from '@trpc/server';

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
 * Routers and Procedures
 */
export const router = t.router;
