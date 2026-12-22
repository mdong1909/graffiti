import type { TeamGlobalSettings } from "@graffiti/db/types";

import { getAppUrl } from "../constants/app";
import { ZCssVarsSchema } from "../types/css-vars";
import { resolveEmailBrandingColors } from "./email-branding-colors";

export const teamGlobalSettingsToBranding = (
  settings: Omit<TeamGlobalSettings, "id">,
  teamId: number,
  hidePoweredBy: boolean,
) => {
  const parsedColors = settings.brandingColors
    ? ZCssVarsSchema.safeParse(settings.brandingColors)
    : null;
  const resolvedBrandingColors = resolveEmailBrandingColors(
    parsedColors?.success ? parsedColors.data : null,
  );

  return {
    ...settings,
    brandingLogo:
      settings.brandingEnabled && settings.brandingLogo
        ? `${getAppUrl()}/api/branding/logo/team/${teamId}`
        : "",
    brandingHidePoweredBy: hidePoweredBy,
    brandingColors: resolvedBrandingColors ?? undefined,
  };
};
