import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import type { TSiteSettingsBannerSchema } from "@graffiti/shared/site-settings/schemas/banner.ts";
import { SITE_SETTINGS_BANNER_ID } from "@graffiti/shared/site-settings/schemas/banner.ts";
import { appearanceHtmlAttrs, DEFAULT_APPEARANCE } from "@graffiti/shared/theme/appearance.ts";
import type { ColorMode } from "@graffiti/shared/theme/appearance.ts";
import { readClockCookie } from "@graffiti/shared/time/time.ts";
import type { ServerClock } from "@graffiti/shared/time/time.ts";
import type { PublicConfig } from "@graffiti/shared/utils/config.ts";
import { getConfig, pickPublicConfig } from "@graffiti/shared/utils/config.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { defineMiddleware } from "void";

import { getSiteSettings } from "~/server/site-settings/get-site-settings";
import { toTeamSession } from "~/server/team/get-active-team";

import type { AppSession } from "../src/client/auth/session";
import { isAnimationsDisabled, isSidebarExpanded, readColorMode } from "../src/server/cookies";
import { getPageTeam } from "../src/server/request-state";
import { getOptionalSessionState } from "../src/server/require-session";
import { CLOCK_COOKIE } from "../src/shared/clock-cookie";

declare module "void" {
  interface CloudContextVariables {
    shared: {
      colorMode: ColorMode;
      disableAnimations: boolean;
      isSidebarExpanded: boolean;
      clock: ServerClock;
      renderedAt: number;
      session: AppSession | null;
      banner: TSiteSettingsBannerSchema | null;
      config: PublicConfig;
    };
  }
}

/**
 * Shared page data: what `root.tsx` and `_authenticated+/_layout.tsx` used to load. Only page
 * requests pay for the session's team and the banner, so API calls stay cheap.
 */
export default defineMiddleware(async (c, next) => {
  const cookieHeader = c.req.header("cookie");

  const colorMode = readColorMode(cookieHeader);

  const isPage = c.isPageRequest();

  const sessionState = isPage ? getOptionalSessionState() : null;

  const [team, banner] = await Promise.all([
    sessionState ? getPageTeam(sessionState.user.id) : null,
    isPage ? getBanner() : null,
  ]);

  c.set("headDefaults", {
    htmlAttrs: {
      ...appearanceHtmlAttrs({ ...DEFAULT_APPEARANCE, mode: colorMode }),
      ...(colorMode !== "auto" && { "data-mantine-color-scheme": colorMode }),
    },
  });

  c.set("shared", {
    colorMode,
    disableAnimations: isAnimationsDisabled(cookieHeader),
    isSidebarExpanded: isSidebarExpanded(cookieHeader),
    // A browser on its first visit has no cookie yet, and is most likely where the estate is.
    clock: readClockCookie(cookieHeader, CLOCK_COOKIE, DEFAULT_DOCUMENT_TIME_ZONE),
    renderedAt: Date.now(),
    session: sessionState
      ? {
          ...sessionState,
          team: toTeamSession(team),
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
