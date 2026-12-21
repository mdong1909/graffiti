import type { AppSession } from '@graffiti/lib/client-only/providers/session';
import { getSiteSettings } from '@graffiti/lib/server-only/site-settings/get-site-settings';
import type { TSiteSettingsBannerSchema } from '@graffiti/lib/server-only/site-settings/schemas/banner';
import { SITE_SETTINGS_BANNER_ID } from '@graffiti/lib/server-only/site-settings/schemas/banner';
import type { PublicConfig } from '@graffiti/lib/utils/config';
import { getConfig, pickPublicConfig } from '@graffiti/lib/utils/config';
import { logger } from '@graffiti/lib/utils/logger';
import { getOrganisationSession } from '@graffiti/trpc/server/organisation-router/get-organisation-session';
import type { Theme } from 'remix-themes';
import { defineMiddleware } from 'void';

import { isAnimationsDisabled, readTheme } from '../src/server/cookies';
import { getOptionalSessionState } from '../src/server/require-session';
import { isRecipientPath } from '../src/server/sections';

declare module 'void' {
  interface CloudContextVariables {
    shared: {
      theme: Theme | null;
      disableAnimations: boolean;
      session: AppSession | null;
      banner: TSiteSettingsBannerSchema | null;
      config: PublicConfig;
    };
  }
}

/**
 * Shared page data: what `root.tsx` and `_authenticated+/_layout.tsx` used to load. Only page
 * requests pay for the session's organisations and the banner, so API calls stay cheap.
 */
export default defineMiddleware(async (c, next) => {
  const cookieHeader = c.req.header('cookie');

  const theme = readTheme(cookieHeader);

  const isPage = c.isPageRequest();

  const sessionState = isPage ? getOptionalSessionState() : null;

  const [organisations, banner] = await Promise.all([
    sessionState ? getOrganisationSession({ userId: sessionState.user.id }) : null,
    isPage ? getBanner() : null,
  ]);

  c.set('headDefaults', {
    ...(theme && {
      htmlAttrs: {
        class: theme,
        'data-theme': theme,
      },
    }),
    ...(isRecipientPath(c.req.path) && {
      bodyAttrs: {
        class: 'graffiti-branded',
      },
    }),
  });

  c.set('shared', {
    theme,
    disableAnimations: isAnimationsDisabled(cookieHeader),
    session: sessionState
      ? {
          ...sessionState,
          organisations: organisations ?? [],
        }
      : null,
    banner,
    config: pickPublicConfig(getConfig()),
  });

  await next();
});

// The banner is cosmetic, so a failed read must not take every page down with it.
const getBanner = async () => {
  const settings = await getSiteSettings().catch((error: unknown) => {
    logger.warn({ err: error }, 'Failed to read the site banner');

    return [];
  });

  const banner = settings.find((setting) => setting.id === SITE_SETTINGS_BANNER_ID);

  return banner?.id === SITE_SETTINGS_BANNER_ID ? banner : null;
};
