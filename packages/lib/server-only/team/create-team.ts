import { db } from '@graffiti/db';
import { OrganisationGroupType, OrganisationMemberRole, TeamMemberRole } from '@graffiti/db/enums';
import { isUniqueViolation } from '@graffiti/db/errors';
import { organisationGroups, teamGlobalSettings, teamGroups, teams, users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { eq } from 'drizzle-orm';
import { match } from 'ts-pattern';

import { LOWEST_ORGANISATION_ROLE, ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { TEAM_INTERNAL_GROUPS } from '../../constants/teams';
import type { ApiRequestMetadata } from '../../universal/extract-request-metadata';
import { generateDatabaseId } from '../../universal/id';
import { generateDefaultTeamSettings } from '../../utils/teams';
import { buildOrganisationAccessCondition } from '../organisation/organisation-access';

export type CreateTeamOptions = {
  /**
   * ID of the user creating the Team.
   */
  userId: number;

  /**
   * Name of the team to display.
   */
  teamName: string;

  /**
   * Unique URL of the team.
   *
   * Used as the URL path, example: https://documenso.com/t/{teamUrl}/settings
   */
  teamUrl: string;

  /**
   * ID of the organisation the team belongs to.
   */
  organisationId: string;

  /**
   * Whether to inherit all members from the organisation.
   */
  inheritMembers: boolean;

  /**
   * List of additional groups to attach to the team.
   */
  groups?: Array<{
    id: string;
    role: TeamMemberRole;
  }>;

  /**
   * Skips the admin rules, for teams the system names itself, as the personal team created at
   * sign-up is.
   */
  bypassAdminRules?: boolean;

  requestMetadata?: ApiRequestMetadata;
};

export const createTeam = async ({
  userId,
  teamName,
  teamUrl,
  organisationId,
  inheritMembers,
  bypassAdminRules,
  requestMetadata,
}: CreateTeamOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
    with: {
      groups: true,
      owner: {
        columns: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Organisation not found.',
    });
  }

  // Inherit internal organisation groups to the team.
  // Organisation Admins/Mangers get assigned as team admins, members get assigned as team members.
  const internalOrganisationGroups = organisation.groups
    .filter((group) => {
      if (group.type !== OrganisationGroupType.INTERNAL_ORGANISATION) {
        return false;
      }

      // If we're inheriting members, allow all internal organisation groups.
      if (inheritMembers) {
        return true;
      }

      // Otherwise, only inherit organisation admins/managers.
      return (
        group.organisationRole === OrganisationMemberRole.ADMIN ||
        group.organisationRole === OrganisationMemberRole.MANAGER
      );
    })
    .map((group) =>
      match(group.organisationRole)
        .with(OrganisationMemberRole.ADMIN, OrganisationMemberRole.MANAGER, () => ({
          organisationGroupId: group.id,
          teamRole: TeamMemberRole.ADMIN,
        }))
        .with(OrganisationMemberRole.MEMBER, () => ({
          organisationGroupId: group.id,
          teamRole: TeamMemberRole.MEMBER,
        }))
        .exhaustive(),
    );

  // Checked up front so admin rules never run for a team the unique constraint would reject.
  const existingTeamWithUrl = await db.query.teams.findFirst({
    where: eq(teams.url, teamUrl),
    columns: {
      id: true,
    },
  });

  if (existingTeamWithUrl) {
    throw new AppError(AppErrorCode.ALREADY_EXISTS, {
      message: 'Team URL already exists',
    });
  }

  if (!bypassAdminRules) {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        twoFactorEnabled: true,
      },
    });

    if (!user) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'User not found.',
      });
    }

    const adminRuleEngine = new AdminRuleEngine({
      requestMetadata: requestMetadata?.requestMetadata,
      requestSource: requestMetadata?.source,
    });

    await adminRuleEngine.runAndAssert({
      trigger: 'TEAM_NAME_CHANGED',
      user,
      organisation,
      team: null,
      newName: teamName,
      newUrl: teamUrl,
    });
  }

  await db
    .transaction(async (tx) => {
      const [teamSettings] = await tx
        .insert(teamGlobalSettings)
        .values({
          ...generateDefaultTeamSettings(),
          defaultRecipients: null,
          id: generateDatabaseId('team_setting'),
        })
        .returning();

      const [team] = await tx
        .insert(teams)
        .values({
          name: teamName,
          url: teamUrl,
          organisationId,
          teamGlobalSettingsId: teamSettings.id,
        })
        .returning();

      // Attach the internal organisation groups to the team.
      if (internalOrganisationGroups.length > 0) {
        await tx.insert(teamGroups).values(
          internalOrganisationGroups.map((group) => ({
            ...group,
            id: generateDatabaseId('team_group'),
            teamId: team.id,
          })),
        );
      }

      // Create the internal team groups.
      for (const teamGroup of TEAM_INTERNAL_GROUPS) {
        const [organisationGroup] = await tx
          .insert(organisationGroups)
          .values({
            id: generateDatabaseId('org_group'),
            type: teamGroup.type,
            organisationRole: LOWEST_ORGANISATION_ROLE,
            organisationId,
          })
          .returning();

        await tx.insert(teamGroups).values({
          id: generateDatabaseId('team_group'),
          teamId: team.id,
          teamRole: teamGroup.teamRole,
          organisationGroupId: organisationGroup.id,
        });
      }
    })
    .catch((error: unknown) => {
      if (isUniqueViolation(error)) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: 'Team URL already exists',
        });
      }

      throw error;
    });
};
