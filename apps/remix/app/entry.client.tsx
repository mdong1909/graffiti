import { logger } from '@documenso/lib/utils/logger';
import { StrictMode, startTransition } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { HydratedRouter } from 'react-router/dom';

import './utils/polyfills/promise-with-resolvers';

/**
 * Logs hydration recoveries (React 19 discards the server HTML and
 * re-renders on the client instead of dying), which are usually caused by
 * browser extensions or early clicks interfering with hydration.
 */
function onRecoverableError(error: unknown, errorInfo: { componentStack?: string }) {
  logger.error({ err: error, errorInfoComponentStack: errorInfo.componentStack }, '[hydration] recovered from error');
}

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter />
    </StrictMode>,
    { onRecoverableError },
  );
});
