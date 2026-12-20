import { db } from '@graffiti/db';
import { OrganisationGroupType } from '@graffiti/db/enums';
import { teamGroups, teams } from '@graffiti/db/schema';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { getMemberRoles } from '@graffiti/lib/server-only/team/get-member-roles';
import { buildTeamAccessCondition } from '@graffiti/lib/server-only/team/team-access';
import { isTeamRoleWithinUserHierarchy } from '@graffiti/lib/utils/teams';
import { and, eq, exists } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import { ZUpdateTeamGroupRequestSchema, ZUpdateTeamGroupResponseSchema } from './update-team-group.types';

export const updateTeamGroupRoute = authenticatedProcedure
  .input(ZUpdateTeamGroupRequestSchema)
  .output(ZUpdateTeamGroupResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { id, data } = input;
    const { user } = ctx;

    ctx.logger.info({
      input: {
        id,
        data: {
          teamRole: data.teamRole,
        },
      },
    });

    const teamGroup = await db.query.teamGroups.findFirst({
      where: (teamGroup) =>
        and(
          eq(teamGroup.id, id),
          exists(
            db
              .select({ id: teams.id })
              .from(teams)
              .where(
                and(
                  eq(teams.id, teamGroup.teamId),
                  buildTeamAccessCondition(teams, {
                    teamId: undefined,
                    userId: user.id,
                    roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
                  }),
                ),
              ),
          ),
        ),
      with: {
        organisationGroup: true,
      },
    });

    if (!teamGroup) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Team group not found',
      });
    }

    if (
      teamGroup.organisationGroup.type === OrganisationGroupType.INTERNAL_ORGANISATION ||
      teamGroup.organisationGroup.type === OrganisationGroupType.INTERNAL_TEAM
    ) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'You are not allowed to update internal groups',
      });
    }

    const { teamRole: currentUserTeamRole } = await getMemberRoles({
      teamId: teamGroup.teamId,
      reference: {
        type: 'User',
        id: user.id,
      },
    });

    if (!isTeamRoleWithinUserHierarchy(currentUserTeamRole, teamGroup.teamRole)) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'You are not allowed to update this team group',
      });
    }

    if (!isTeamRoleWithinUserHierarchy(currentUserTeamRole, data.teamRole)) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'You are not allowed to set a team role higher than your own',
      });
    }

    await db
      .update(teamGroups)
      .set({
        teamRole: data.teamRole,
      })
      .where(eq(teamGroups.id, id));
  });
