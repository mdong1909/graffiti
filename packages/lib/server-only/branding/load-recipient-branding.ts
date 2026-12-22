import type { TCssVarsSchema } from "../../types/css-vars";
import { ZCssVarsSchema } from "../../types/css-vars";
import { getTeamSettings } from "../team/get-team-settings";

export type RecipientBrandingPayload = {
  allowCustomBranding: boolean;
  hidePoweredBy: boolean;
  colors: TCssVarsSchema | null;
  css: string | null;
};

/**
 * Resolve the branding payload for a recipient-facing route, given the team
 * the envelope/document belongs to. Reads inherited team-or-org branding settings,
 * and returns a payload safe to send to the client.
 *
 * Returns a minimal disabled payload if the team has branding turned off.
 */
export const loadRecipientBrandingByTeamId = async ({
  teamId,
}: {
  teamId: number;
}): Promise<RecipientBrandingPayload> => {
  const settings = await getTeamSettings({ teamId });

  if (!settings.brandingEnabled) {
    return {
      allowCustomBranding: false,
      hidePoweredBy: true,
      colors: null,
      css: null,
    };
  }

  // brandingColors is stored as JSON; parse defensively. Drop unknown keys via Zod.
  const parsedColors = settings.brandingColors
    ? ZCssVarsSchema.safeParse(settings.brandingColors)
    : null;

  return {
    allowCustomBranding: true,
    hidePoweredBy: true,
    colors: parsedColors?.success ? parsedColors.data : null,
    css: settings.brandingCss && settings.brandingCss.length > 0 ? settings.brandingCss : null,
  };
};
