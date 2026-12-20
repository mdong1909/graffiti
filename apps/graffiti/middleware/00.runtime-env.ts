import { setRuntimeEnv } from '@graffiti/lib/utils/env';
import { defineMiddleware } from 'void';

import env from '../env';

// VOID-WORKAROUND(env-shim): packages read config through `env()`, which only sees the values given
// here. P2-I replaces those reads with `env.KEY` from `void/env` and deletes this middleware.
export default defineMiddleware(async (_c, next) => {
  const values: Record<string, string | undefined> = {};

  for (const [key, value] of Object.entries(env)) {
    values[key] = typeof value === 'string' ? value : undefined;
  }

  setRuntimeEnv(values);

  await next();
});
