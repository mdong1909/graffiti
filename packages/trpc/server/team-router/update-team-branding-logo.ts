import { db } from '@graffiti/db';
import { teamGlobalSettings } from '@graffiti/db/schema';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildBrandingLogoData } from '@graffiti/lib/server-only/branding/store-branding-logo';
import { buildTeamAccessCondition } from '@graffiti/lib/server-only/team/team-access';
import { eq } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZUpdateTeamBrandingLogoRequestSchema,
  ZUpdateTeamBrandingLogoResponseSchema,
} from './update-team-branding-logo.types';

export const updateTeamBrandingLogoRoute = authenticatedProcedure
  .input(ZUpdateTeamBrandingLogoRequestSchema)
  .output(ZUpdateTeamBrandingLogoResponseSchema)
  .mutation(async ({ ctx, input }) => {
    const { user } = ctx;
    const { payload, brandingLogo } = input;
    const { teamId } = payload;

    ctx.logger.info({
      input: {
        teamId,
      },
    });

    const team = await db.query.teams.findFirst({
      where: (team) =>
        buildTeamAccessCondition(team, {
          teamId,
          userId: user.id,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
        }),
    });

    if (!team) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'You do not have permission to update this team.',
      });
    }

    // Setting a logo requires the custom-branding entitlement; clearing it is
    // always allowed so a downgraded team can still remove its logo.
    const brandingLogoValue = brandingLogo ? await buildBrandingLogoData(brandingLogo) : '';

    await db
      .update(teamGlobalSettings)
      .set({
        brandingLogo: brandingLogoValue,
      })
      .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));
  });
