import type { OrganisationGroupType, OrganisationMemberRole, TeamMemberRole } from '@graffiti/db/enums';
import { findTeamGroups } from '@graffiti/lib/server-only/team/find-team-groups';
import { findTeamMembers } from '@graffiti/lib/server-only/team/find-team-members';
import { findTeams } from '@graffiti/lib/server-only/team/find-teams';
import type { getTeam } from '@graffiti/lib/server-only/team/get-team';
import { getTeamById, getTeamByUrl } from '@graffiti/lib/server-only/team/get-team';
import { getTeamMembers } from '@graffiti/lib/server-only/team/get-team-members';
import { getWebhooksByTeamId } from '@graffiti/lib/server-only/webhooks/get-webhooks-by-team-id';
import { dataView, hasNestedSelection, list, reference } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import { requireViewer } from '../context';
import { fateType } from '../define';
import { nullWhenNotFound } from '../errors';
import { organisationDataView } from '../organisation/types';
import type { Organisation } from '../organisation/types';
import { toWebhookRecord, webhookDataView } from '../webhook/types';
import type { Webhook, WebhookRecord } from '../webhook/types';
import { argsRecordId, parseArgsRecordId } from './args-record-id';
import { ZTeamGroupsFiltersSchema, ZTeamMembersFiltersSchema, ZTeamsFiltersSchema } from './filters';
import { nullWhenRefused } from './refused';

/**
 * A member of a team: an organisation member, with the role they hold in this team. The id is
 * `<teamId>:<organisation member id>`, since the same person holds a different role in each team.
 */
export type TeamMemberRecord = {
  id: string;
  teamId: number;
  memberId: string;
  userId: number;
  teamRole: TeamMemberRole;
  organisationRole: OrganisationMemberRole;
  email: string;
  name: string | null;
  avatarImageId: string | null;
  createdAt: string;
};

export const teamMemberDataView = dataView<TeamMemberRecord>('TeamMember')({
  id: true,
  teamId: true,
  memberId: true,
  userId: true,
  teamRole: true,
  organisationRole: true,
  email: true,
  name: true,
  avatarImageId: true,
  createdAt: true,
});

export type TeamMember = Entity<typeof teamMemberDataView, 'TeamMember'>;

export type TeamRecord = {
  id: number;
  name: string;
  url: string;
  organisationId: string;
  avatarImageId: string | null;
  /**
   * ISO time.
   */
  createdAt: string;
  /**
   * The viewer's highest role in it.
   */
  currentTeamRole: TeamMemberRole;
  /**
   * The team's own settings row as JSON text, where null means "inherit from the organisation". JSON columns in it
   * (branding colours, default recipients) would otherwise read as lists of records.
   */
  teamSettings: string;
  /**
   * Its webhooks, newest first, without the external 2FA endpoint. Empty for a member who cannot manage the team.
   */
  webhooks: Array<WebhookRecord>;
  /**
   * Every member, loaded only when selected.
   */
  members: Array<TeamMemberRecord>;
};

export const teamDataView = dataView<TeamRecord>('Team')({
  id: true,
  name: true,
  url: true,
  avatarImageId: true,
  createdAt: true,
  currentTeamRole: true,
  teamSettings: true,
  organisation: reference(organisationDataView, { from: 'organisationId' }),
  webhooks: list(webhookDataView),
  members: list(teamMemberDataView),
});

export type Team = Entity<
  typeof teamDataView,
  'Team',
  {
    organisation: Organisation | null;
    webhooks: Array<Webhook>;
    members: Array<TeamMember>;
  }
>;

/**
 * Teams the viewer belongs to. Any other id loads nothing, the same as a team that does not exist.
 */
export const teamType = fateType<TeamRecord>({
  view: teamDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const viewer = requireViewer(ctx);
    const withWebhooks = hasNestedSelection(plan.selectedPaths, 'webhooks');
    const withMembers = hasNestedSelection(plan.selectedPaths, 'members');

    const teams = await Promise.all(
      ids.map(async (id) => {
        const team = await getTeamById({
          userId: viewer.id,
          teamId: Number(id),
        }).catch(nullWhenNotFound);

        if (!team) {
          return null;
        }

        const webhooks = withWebhooks
          ? ((await getWebhooksByTeamId(team.id, viewer.id).catch(nullWhenNotFound)) ?? [])
          : [];

        const members = withMembers
          ? ((await getTeamMembers({
              userId: viewer.id,
              teamId: team.id,
            }).catch(nullWhenRefused)) ?? [])
          : [];

        return {
          ...toTeamRecord(team),
          webhooks: webhooks.map(toWebhookRecord),
          members: members.map((member) => toTeamMemberRecord(team.id, member)),
        };
      }),
    );

    return teams.filter((team) => team !== null);
  },
  root: {
    name: 'team',
    id: async (ctx, args) => {
      if (typeof args?.url !== 'string') {
        return null;
      }

      const team = await getTeamByUrl({
        userId: requireViewer(ctx).id,
        teamUrl: args.url,
      }).catch(nullWhenNotFound);

      return team ? String(team.id) : null;
    },
  },
});

/**
 * A team member read by its `<teamId>:<memberId>` id, for a viewer who belongs to that team.
 */
export const teamMemberType = fateType<TeamMemberRecord>({
  view: teamMemberDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);
    const teamIds = [...new Set(ids.map((id) => Number(id.split(':')[0])))];

    const members = await Promise.all(
      teamIds.map(async (teamId) => {
        const teamMembers = await getTeamMembers({
          userId: viewer.id,
          teamId,
        }).catch(nullWhenRefused);

        return (teamMembers ?? []).map((member) => toTeamMemberRecord(teamId, member));
      }),
    );

    return members.flat().filter((member) => ids.includes(member.id));
  },
});

/**
 * A page of a team's members as the members table pages them, keyed by its filters.
 */
export type TeamMembersPageRecord = {
  id: string;
  members: Array<TeamMemberRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const teamMembersPageDataView = dataView<TeamMembersPageRecord>('TeamMembersPage')({
  id: true,
  members: list(teamMemberDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type TeamMembersPage = Entity<typeof teamMembersPageDataView, 'TeamMembersPage', { members: Array<TeamMember> }>;

export const teamMembersPageType = fateType<TeamMembersPageRecord>({
  view: teamMembersPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseArgsRecordId(ZTeamMembersFiltersSchema, id);

        if (!filters) {
          return null;
        }

        const result = await findTeamMembers({
          userId: viewer.id,
          ...filters,
        }).catch(nullWhenRefused);

        return (
          result && {
            id,
            members: result.data.map((member) => toTeamMemberRecord(filters.teamId, member)),
            count: result.count,
            currentPage: result.currentPage,
            perPage: result.perPage,
            totalPages: result.totalPages,
          }
        );
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'teamMembers',
    id: (_ctx, args) => argsRecordId(ZTeamMembersFiltersSchema, args),
  },
});

export type TeamGroupMemberRecord = {
  /**
   * The organisation member's id.
   */
  id: string;
  userId: number;
  name: string;
  email: string;
  avatarImageId: string | null;
};

export const teamGroupMemberDataView = dataView<TeamGroupMemberRecord>('TeamGroupMember')({
  id: true,
  userId: true,
  name: true,
  email: true,
  avatarImageId: true,
});

export type TeamGroupMember = Entity<typeof teamGroupMemberDataView, 'TeamGroupMember'>;

export type TeamGroupRecord = {
  id: string;
  teamId: number;
  teamRole: TeamMemberRole;
  name: string;
  organisationGroupId: string;
  organisationGroupType: OrganisationGroupType;
  members: Array<TeamGroupMemberRecord>;
};

export const teamGroupDataView = dataView<TeamGroupRecord>('TeamGroup')({
  id: true,
  teamId: true,
  teamRole: true,
  name: true,
  organisationGroupId: true,
  organisationGroupType: true,
  members: list(teamGroupMemberDataView),
});

export type TeamGroup = Entity<typeof teamGroupDataView, 'TeamGroup', { members: Array<TeamGroupMember> }>;

/**
 * A page of a team's groups as the groups table pages them, keyed by its filters.
 */
export type TeamGroupsPageRecord = {
  id: string;
  groups: Array<TeamGroupRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const teamGroupsPageDataView = dataView<TeamGroupsPageRecord>('TeamGroupsPage')({
  id: true,
  groups: list(teamGroupDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type TeamGroupsPage = Entity<typeof teamGroupsPageDataView, 'TeamGroupsPage', { groups: Array<TeamGroup> }>;

export const teamGroupMemberType = fateType<TeamGroupMemberRecord>({
  view: teamGroupMemberDataView,
  byIds: async () => [],
});

export const teamGroupType = fateType<TeamGroupRecord>({
  view: teamGroupDataView,
  byIds: async () => [],
});

export const teamGroupsPageType = fateType<TeamGroupsPageRecord>({
  view: teamGroupsPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseArgsRecordId(ZTeamGroupsFiltersSchema, id);

        if (!filters) {
          return null;
        }

        const result = await findTeamGroups({
          userId: viewer.id,
          ...filters,
        });

        return {
          id,
          groups: result.data,
          count: result.count,
          currentPage: result.currentPage,
          perPage: result.perPage,
          totalPages: result.totalPages,
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'teamGroups',
    id: (_ctx, args) => argsRecordId(ZTeamGroupsFiltersSchema, args),
  },
});

/**
 * A team as an organisation's teams table lists it.
 */
export type TeamSummaryRecord = {
  id: number;
  name: string;
  url: string;
  avatarImageId: string | null;
  createdAt: string;
  currentTeamRole: TeamMemberRole;
};

export const teamSummaryDataView = dataView<TeamSummaryRecord>('TeamSummary')({
  id: true,
  name: true,
  url: true,
  avatarImageId: true,
  createdAt: true,
  currentTeamRole: true,
});

export type TeamSummary = Entity<typeof teamSummaryDataView, 'TeamSummary'>;

export type TeamsPageRecord = {
  id: string;
  teams: Array<TeamSummaryRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const teamsPageDataView = dataView<TeamsPageRecord>('TeamsPage')({
  id: true,
  teams: list(teamSummaryDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type TeamsPage = Entity<typeof teamsPageDataView, 'TeamsPage', { teams: Array<TeamSummary> }>;

export const teamSummaryType = fateType<TeamSummaryRecord>({
  view: teamSummaryDataView,
  byIds: async () => [],
});

/**
 * A page of the teams in an organisation that the viewer can see, keyed by its filters.
 */
export const teamsPageType = fateType<TeamsPageRecord>({
  view: teamsPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseArgsRecordId(ZTeamsFiltersSchema, id);

        if (!filters) {
          return null;
        }

        const result = await findTeams({
          userId: viewer.id,
          ...filters,
        });

        return {
          id,
          teams: result.data.map((team) => ({
            id: team.id,
            name: team.name,
            url: team.url,
            avatarImageId: team.avatarImageId,
            createdAt: team.createdAt.toISOString(),
            currentTeamRole: team.currentTeamRole,
          })),
          count: result.count,
          currentPage: result.currentPage,
          perPage: result.perPage,
          totalPages: result.totalPages,
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'teams',
    id: (_ctx, args) => argsRecordId(ZTeamsFiltersSchema, args),
  },
});

export const toTeamRecord = (team: Awaited<ReturnType<typeof getTeam>>): TeamRecord => {
  const { id: _settingsId, ...teamSettings } = team.teamSettings;

  return {
    id: team.id,
    name: team.name,
    url: team.url,
    organisationId: team.organisationId,
    avatarImageId: team.avatarImageId,
    createdAt: team.createdAt.toISOString(),
    currentTeamRole: team.currentTeamRole,
    teamSettings: JSON.stringify(teamSettings),
    webhooks: [],
    members: [],
  };
};

const toTeamMemberRecord = (
  teamId: number,
  member: {
    id: string;
    userId: number;
    teamRole: TeamMemberRole;
    organisationRole: OrganisationMemberRole;
    email: string;
    name: string | null;
    avatarImageId: string | null;
    createdAt: Date;
  },
): TeamMemberRecord => ({
  id: `${teamId}:${member.id}`,
  teamId,
  memberId: member.id,
  userId: member.userId,
  teamRole: member.teamRole,
  organisationRole: member.organisationRole,
  email: member.email,
  name: member.name,
  avatarImageId: member.avatarImageId,
  createdAt: member.createdAt.toISOString(),
});

export default [
  teamType,
  teamMemberType,
  teamMembersPageType,
  teamGroupMemberType,
  teamGroupType,
  teamGroupsPageType,
  teamSummaryType,
  teamsPageType,
];
