import { defineMiddleware } from 'void';

import { applyWorkerBindings } from '../src/server/runtime-bindings';

export default defineMiddleware(async (c, next) => {
  applyWorkerBindings(c.env);

  await next();
});
