import { envelopeRouter } from './envelope-router/router';
import { router } from './trpc';

export const appRouter = router({
  envelope: envelopeRouter,
});

export type AppRouter = typeof appRouter;
