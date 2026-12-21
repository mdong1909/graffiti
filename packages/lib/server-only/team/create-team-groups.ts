import { db } from '@graffiti/db';
import { OrganisationGroupType, OrganisationMemberRole, TeamMemberRole } from '@graffiti/db/enums';
import { teamGroups } from '@graffiti/db/schema';
import { ALLOWED_TEAM_GROUP_TYPES, TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { getMemberRoles } from '@graffiti/lib/server-only/team/get-member-roles';
import { buildTeamAccessCondition } from '@graffiti/lib/server-only/team/team-access';
import type { TCreateTeamGroupsRequest } from '@graffiti/lib/types/team/create-team-groups.types';
import { generateDatabaseId } from '@graffiti/lib/universal/id';
import { isTeamRoleWithinUserHierarchy } from '@graffiti/lib/utils/teams';

export type CreateTeamGroupsOptions = TCreateTeamGroupsRequest & {
  userId: number;
};

export const createTeamGroups = async ({ userId, teamId, groups }: CreateTeamGroupsOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
      }),
    with: {
      organisation: {
        with: {
          groups: {
            with: {
              teamGroups: true,
            },
          },
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const { teamRole: currentUserTeamRole } = await getMemberRoles({
    teamId,
    reference: {
      type: 'User',
      id: userId,
    },
  });

  // Hard validation — these failures indicate programming or authorisation
  // errors and should reject the whole request.
  const isValid = groups.every((group) => {
    const organisationGroup = team.organisation.groups.find(({ id }) => id === group.organisationGroupId);

    // Only allow specific organisation groups to be used as a reference for team groups.
    if (!organisationGroup?.type || !ALLOWED_TEAM_GROUP_TYPES.includes(organisationGroup.type)) {
      return false;
    }

    // The "EVERYONE" organisation group can only have the "TEAM MEMBER" role for now.
    if (
      organisationGroup.type === OrganisationGroupType.INTERNAL_ORGANISATION &&
      organisationGroup.organisationRole === OrganisationMemberRole.MEMBER &&
      group.teamRole !== TeamMemberRole.MEMBER
    ) {
      return false;
    }

    // Check that the user has permission to add the group to the team.
    if (!isTeamRoleWithinUserHierarchy(currentUserTeamRole, group.teamRole)) {
      return false;
    }

    return true;
  });

  if (!isValid) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'Invalid groups',
    });
  }

  // Silently drop groups already attached to the team. Makes the create
  // idempotent for the common race where a group was added between the
  // picker fetch and the submit.
  const filteredGroups = groups.filter((group) => {
    const organisationGroup = team.organisation.groups.find(({ id }) => id === group.organisationGroupId);

    return !organisationGroup?.teamGroups.some((teamGroup) => teamGroup.teamId === teamId);
  });

  if (filteredGroups.length === 0) {
    return;
  }

  await db.insert(teamGroups).values(
    filteredGroups.map((group) => ({
      id: generateDatabaseId('team_group'),
      teamId,
      organisationGroupId: group.organisationGroupId,
      teamRole: group.teamRole,
    })),
  );
};
