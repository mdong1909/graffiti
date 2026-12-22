import type { TSiteSettingsBannerSchema } from "@graffiti/shared/site-settings/schemas/banner.ts";
import { SITE_SETTINGS_BANNER_ID } from "@graffiti/shared/site-settings/schemas/banner.ts";
import type { PublicConfig } from "@graffiti/shared/utils/config.ts";
import { getConfig, pickPublicConfig } from "@graffiti/shared/utils/config.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import type { AppSession } from "@graffiti/ui/providers/session";
import type { Theme } from "remix-themes";
import { defineMiddleware } from "void";

import { getSiteSettings } from "~/server/site-settings/get-site-settings";
import { getTeamsSession } from "~/server/team/get-teams-session";

import { isAnimationsDisabled, readTheme } from "../src/server/cookies";
import { getOptionalSessionState } from "../src/server/require-session";

declare module "void" {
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
 * requests pay for the session's teams and the banner, so API calls stay cheap.
 */
export default defineMiddleware(async (c, next) => {
  const cookieHeader = c.req.header("cookie");

  const theme = readTheme(cookieHeader);

  const isPage = c.isPageRequest();

  const sessionState = isPage ? getOptionalSessionState() : null;

  const [teams, banner] = await Promise.all([
    sessionState ? getTeamsSession({ userId: sessionState.user.id }) : null,
    isPage ? getBanner() : null,
  ]);

  c.set("headDefaults", {
    ...(theme && {
      htmlAttrs: {
        class: theme,
        "data-theme": theme,
        "data-mantine-color-scheme": theme,
      },
    }),
  });

  c.set("shared", {
    theme,
    disableAnimations: isAnimationsDisabled(cookieHeader),
    session: sessionState
      ? {
          ...sessionState,
          teams: teams ?? [],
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
    logger.warn({ err: error }, "Failed to read the site banner");

    return [];
  });

  const banner = settings.find((setting) => setting.id === SITE_SETTINGS_BANNER_ID);

  return banner?.id === SITE_SETTINGS_BANNER_ID ? banner : null;
};
