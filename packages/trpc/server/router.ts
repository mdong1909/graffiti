import { adminRouter } from './admin-router/router';
import { documentRouter } from './document-router/router';
import { enterpriseRouter } from './enterprise-router/router';
import { envelopeRouter } from './envelope-router/router';
import { recipientRouter } from './recipient-router/router';
import { router } from './trpc';

export const appRouter = router({
  enterprise: enterpriseRouter,
  envelope: envelopeRouter,
  document: documentRouter,
  recipient: recipientRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
