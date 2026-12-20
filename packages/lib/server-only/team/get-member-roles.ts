import { db } from '@graffiti/db';
import { organisationGroupMembers, organisationMembers } from '@graffiti/db/schema';
import type { AnyColumn } from 'drizzle-orm';
import { and, eq, exists } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { getHighestOrganisationRoleInGroup } from '../../utils/organisations';
import { getHighestTeamRoleInGroup } from '../../utils/teams';

type MemberReference =
  | {
      type: 'User';
      id: number;
    }
  | {
      type: 'Member';
      id: string;
    };

const buildMemberInGroupCondition = (groupId: AnyColumn, reference: MemberReference) => {
  return exists(
    db
      .select({ id: organisationGroupMembers.id })
      .from(organisationGroupMembers)
      .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
      .where(
        and(
          eq(organisationGroupMembers.groupId, groupId),
          reference.type === 'User'
            ? eq(organisationMembers.userId, reference.id)
            : eq(organisationMembers.id, reference.id),
        ),
      ),
  );
};

type GetMemberRolesOptions = {
  teamId: number;
  reference:
    | {
        type: 'User';
        id: number;
      }
    | {
        type: 'Member';
        id: string;
      };
};

/**
 * Returns the highest Team role of a given member or user of a team
 */
export const getMemberRoles = async ({ teamId, reference }: GetMemberRolesOptions) => {
  // Enforce incase teamId undefined slips through due to invalid types.
  if (teamId === undefined) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Team not found',
    });
  }

  const team = await db.query.teams.findFirst({
    where: (team, { eq }) => eq(team.id, teamId),
    with: {
      teamGroups: {
        where: (teamGroup) => buildMemberInGroupCondition(teamGroup.organisationGroupId, reference),
      },
    },
  });

  if (!team || team.teamGroups.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Roles not found',
    });
  }

  return {
    // Todo: Would be nice bonus to have. If implemented make sure to test hard.
    // organisationRole: getHighestOrganisationRoleInGroup(),
    teamRole: getHighestTeamRoleInGroup(team.teamGroups),
  };
};

type GetMemberOrganisationRoleOptions = {
  organisationId: string;
  reference:
    | {
        type: 'User';
        id: number;
      }
    | {
        type: 'Member';
        id: string;
      };
};

/**
 * Returns the highest Organisation of a given organisation member
 */
export const getMemberOrganisationRole = async ({ organisationId, reference }: GetMemberOrganisationRoleOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation, { eq }) => eq(organisation.id, organisationId),
    with: {
      groups: {
        where: (group) => buildMemberInGroupCondition(group.id, reference),
      },
    },
  });

  if (!organisation || organisation.groups.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Roles not found',
    });
  }

  return getHighestOrganisationRoleInGroup(organisation.groups);
};
