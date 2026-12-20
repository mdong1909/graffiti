import { dynamicActivate } from '@documenso/lib/utils/i18n';
import { logger } from '@documenso/lib/utils/logger';
import { i18n } from '@lingui/core';
import { detect, fromHtmlTag } from '@lingui/detect-locale';
import { I18nProvider } from '@lingui/react';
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

async function main() {
  const locale = detect(fromHtmlTag('lang')) || 'en';

  await dynamicActivate(locale);

  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <I18nProvider i18n={i18n}>
          <HydratedRouter />
        </I18nProvider>
      </StrictMode>,
      { onRecoverableError },
    );
  });
}

// eslint-disable-next-line @typescript-eslint/no-floating-promises
main();
