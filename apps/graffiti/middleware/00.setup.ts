import { defineMiddleware } from 'void';

import '../src/server/setup';

export default defineMiddleware(async (_c, next) => {
  await next();
});
