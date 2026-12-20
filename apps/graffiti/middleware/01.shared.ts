import type { Theme } from 'remix-themes';
import { defineMiddleware } from 'void';

import { isAnimationsDisabled, readTheme, readUserPreferences } from '../src/server/cookies';
import type { TUserPreferences } from '../src/shared/user-preferences';

declare module 'void' {
  interface CloudContextVariables {
    shared: {
      theme: Theme | null;
      disableAnimations: boolean;
      userPreferences: TUserPreferences;
    };
  }
}

// Session, organisations and public config join the shared data with P2-C, once `void/auth` owns the session.
export default defineMiddleware(async (c, next) => {
  const cookieHeader = c.req.header('cookie');

  const theme = readTheme(cookieHeader);

  if (theme) {
    c.set('headDefaults', {
      htmlAttrs: {
        class: theme,
        'data-theme': theme,
      },
    });
  }

  c.set('shared', {
    theme,
    disableAnimations: isAnimationsDisabled(cookieHeader),
    userPreferences: readUserPreferences(cookieHeader),
  });

  await next();
});
