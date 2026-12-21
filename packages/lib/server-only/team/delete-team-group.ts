import { db } from '@graffiti/db';
import { OrganisationGroupType, OrganisationMemberRole } from '@graffiti/db/enums';
import { teamGroups } from '@graffiti/db/schema';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { getMemberRoles } from '@graffiti/lib/server-only/team/get-member-roles';
import { buildTeamAccessCondition } from '@graffiti/lib/server-only/team/team-access';
import type { TDeleteTeamGroupRequest } from '@graffiti/lib/types/team/delete-team-group.types';
import { isTeamRoleWithinUserHierarchy } from '@graffiti/lib/utils/teams';
import { and, eq } from 'drizzle-orm';

export type DeleteTeamGroupOptions = TDeleteTeamGroupRequest & {
  userId: number;
};

export const deleteTeamGroup = async ({ userId, teamGroupId, teamId }: DeleteTeamGroupOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
      }),
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const group = await db.query.teamGroups.findFirst({
    where: and(eq(teamGroups.id, teamGroupId), eq(teamGroups.teamId, teamId)),
    with: {
      organisationGroup: true,
    },
  });

  if (!group) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Team group not found',
    });
  }

  // You cannot delete internal team groups. These are the system-managed
  // admin/manager/member groups that back the team's role-based access, and
  // deleting them would silently strip team members of their access.
  if (group.organisationGroup.type === OrganisationGroupType.INTERNAL_TEAM) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not allowed to delete internal team groups',
    });
  }

  // You cannot delete internal organisation groups.
  // The only exception is deleting the "member" organisation group which is used to allow
  // all organisation members to access a team.
  if (
    group.organisationGroup.type === OrganisationGroupType.INTERNAL_ORGANISATION &&
    group.organisationGroup.organisationRole !== OrganisationMemberRole.MEMBER
  ) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not allowed to delete internal organisaion groups',
    });
  }

  const { teamRole: currentUserTeamRole } = await getMemberRoles({
    teamId,
    reference: {
      type: 'User',
      id: userId,
    },
  });

  if (!isTeamRoleWithinUserHierarchy(currentUserTeamRole, group.teamRole)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not allowed to delete this team group',
    });
  }

  await db.delete(teamGroups).where(and(eq(teamGroups.id, teamGroupId), eq(teamGroups.teamId, teamId)));
};
