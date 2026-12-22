import { db } from "@graffiti/db";
import { teamGlobalSettings } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import { buildBrandingLogoData } from "../branding/store-branding-logo";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamBrandingLogoOptions = {
  userId: number;
  teamId: number;
  /**
   * The new logo, already checked for size and type. Left out to clear it.
   */
  brandingLogo?: File;
};

export const updateTeamBrandingLogo = async ({
  userId,
  teamId,
  brandingLogo,
}: UpdateTeamBrandingLogoOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "You do not have permission to update this team.",
    });
  }

  // Setting a logo requires the custom-branding entitlement; clearing it is
  // always allowed so a downgraded team can still remove its logo.
  const brandingLogoValue = brandingLogo ? await buildBrandingLogoData(brandingLogo) : "";

  await db
    .update(teamGlobalSettings)
    .set({
      brandingLogo: brandingLogoValue,
    })
    .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));
};
