import type { TeamMemberInviteStatus, TeamMemberRole, TeamType } from "@graffiti/db/enums";
import { findTeamMemberInvites } from "@graffiti/lib/server-only/team/find-team-member-invites";
import { findTeamMembers } from "@graffiti/lib/server-only/team/find-team-members";
import { findTeams } from "@graffiti/lib/server-only/team/find-teams";
import type { getTeam } from "@graffiti/lib/server-only/team/get-team";
import { getTeamById, getTeamByUrl } from "@graffiti/lib/server-only/team/get-team";
import { getTeamAuthenticationPortal } from "@graffiti/lib/server-only/team/get-team-authentication-portal";
import { getTeamMemberInvitesForEmail } from "@graffiti/lib/server-only/team/get-team-member-invites-for-email";
import { getTeamMembers } from "@graffiti/lib/server-only/team/get-team-members";
import { getTeamQuotaFlags } from "@graffiti/lib/server-only/team/get-team-quota-flags";
import { getWebhooksByTeamId } from "@graffiti/lib/server-only/webhooks/get-webhooks-by-team-id";
import { dataView, hasNestedSelection, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { requireViewer } from "../context";
import { fateType } from "../define";
import { nullWhenNotFound } from "../errors";
import { toWebhookRecord, webhookDataView } from "../webhook/types";
import type { Webhook, WebhookRecord } from "../webhook/types";
import { argsRecordId, parseArgsRecordId } from "./args-record-id";
import {
  ZTeamInvitationsFiltersSchema,
  ZTeamMemberInvitesFiltersSchema,
  ZTeamMembersFiltersSchema,
  ZTeamsFiltersSchema,
} from "./filters";
import { nullWhenRefused } from "./refused";

export type TeamMemberRecord = {
  id: string;
  teamId: number;
  userId: number;
  teamRole: TeamMemberRole;
  email: string;
  name: string | null;
  avatarImageId: string | null;
  createdAt: string;
};

export const teamMemberDataView = dataView<TeamMemberRecord>("TeamMember")({
  id: true,
  teamId: true,
  userId: true,
  teamRole: true,
  email: true,
  name: true,
  avatarImageId: true,
  createdAt: true,
});

export type TeamMember = Entity<typeof teamMemberDataView, "TeamMember">;

/**
 * Booleans only: usage counts and quota caps never reach the client. Its id is the team's.
 */
export type TeamQuotaFlagsRecord = {
  id: number;
  isDocumentQuotaExceeded: boolean;
  isEmailQuotaExceeded: boolean;
  isApiQuotaExceeded: boolean;
  isDocumentQuotaNearing: boolean;
  isEmailQuotaNearing: boolean;
  isApiQuotaNearing: boolean;
};

export const teamQuotaFlagsDataView = dataView<TeamQuotaFlagsRecord>("TeamQuotaFlags")({
  id: true,
  isDocumentQuotaExceeded: true,
  isEmailQuotaExceeded: true,
  isApiQuotaExceeded: true,
  isDocumentQuotaNearing: true,
  isEmailQuotaNearing: true,
  isApiQuotaNearing: true,
});

export type TeamQuotaFlags = Entity<typeof teamQuotaFlagsDataView, "TeamQuotaFlags">;

/**
 * The team's SSO portal, without its client secret. Its id is the team's.
 */
export type TeamAuthenticationPortalRecord = {
  id: number;
  defaultTeamRole: TeamMemberRole;
  enabled: boolean;
  clientId: string;
  wellKnownUrl: string;
  autoProvisionUsers: boolean;
  allowedDomains: Array<string>;
  allowPersonalTeams: boolean;
  clientSecretProvided: boolean;
};

export const teamAuthenticationPortalDataView = dataView<TeamAuthenticationPortalRecord>(
  "TeamAuthenticationPortal",
)({
  id: true,
  defaultTeamRole: true,
  enabled: true,
  clientId: true,
  wellKnownUrl: true,
  autoProvisionUsers: true,
  allowedDomains: true,
  allowPersonalTeams: true,
  clientSecretProvided: true,
});

export type TeamAuthenticationPortal = Entity<
  typeof teamAuthenticationPortalDataView,
  "TeamAuthenticationPortal"
>;

export type TeamRecord = {
  id: number;
  name: string;
  url: string;
  type: TeamType;
  ownerUserId: number;
  avatarImageId: string | null;
  /**
   * ISO time.
   */
  createdAt: string;
  currentTeamRole: TeamMemberRole;
  /**
   * The team's settings row as JSON text. JSON columns in it (branding colours, default recipients) would otherwise
   * read as lists of records.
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
  /**
   * Loaded only when selected.
   */
  quotaFlags: TeamQuotaFlagsRecord | null;
  /**
   * Null unless the viewer can manage the team and its claim allows a portal. Loaded only when selected.
   */
  authenticationPortal: TeamAuthenticationPortalRecord | null;
};

export const teamDataView = dataView<TeamRecord>("Team")({
  id: true,
  name: true,
  url: true,
  type: true,
  ownerUserId: true,
  avatarImageId: true,
  createdAt: true,
  currentTeamRole: true,
  teamSettings: true,
  webhooks: list(webhookDataView),
  members: list(teamMemberDataView),
  quotaFlags: teamQuotaFlagsDataView,
  authenticationPortal: teamAuthenticationPortalDataView,
});

export type Team = Entity<
  typeof teamDataView,
  "Team",
  {
    webhooks: Array<Webhook>;
    members: Array<TeamMember>;
    quotaFlags: TeamQuotaFlags | null;
    authenticationPortal: TeamAuthenticationPortal | null;
  }
>;

/**
 * Teams the viewer belongs to. Any other id loads nothing, the same as a team that does not exist.
 */
export const teamType = fateType<TeamRecord>({
  view: teamDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const viewer = requireViewer(ctx);
    const withWebhooks = hasNestedSelection(plan.selectedPaths, "webhooks");
    const withMembers = hasNestedSelection(plan.selectedPaths, "members");
    const withQuotaFlags = hasNestedSelection(plan.selectedPaths, "quotaFlags");
    const withAuthenticationPortal = hasNestedSelection(plan.selectedPaths, "authenticationPortal");

    const teams = await Promise.all(
      ids.map(async (id) => {
        const team = await getTeamById({
          userId: viewer.id,
          teamId: Number(id),
        }).catch(nullWhenNotFound);

        if (!team) {
          return null;
        }

        const [webhooks, members, quotaFlags, authenticationPortal] = await Promise.all([
          withWebhooks ? getWebhooksByTeamId(team.id, viewer.id).catch(nullWhenNotFound) : null,
          withMembers
            ? getTeamMembers({
                userId: viewer.id,
                teamId: team.id,
              }).catch(nullWhenRefused)
            : null,
          withQuotaFlags
            ? getTeamQuotaFlags({
                userId: viewer.id,
                teamId: team.id,
              }).catch(nullWhenRefused)
            : null,
          withAuthenticationPortal
            ? getTeamAuthenticationPortal({
                userId: viewer.id,
                teamId: team.id,
              }).catch(nullWhenRefused)
            : null,
        ]);

        return {
          ...toTeamRecord(team),
          webhooks: (webhooks ?? []).map(toWebhookRecord),
          members: (members ?? []).map((member) => toTeamMemberRecord(team.id, member)),
          quotaFlags: quotaFlags && {
            id: team.id,
            ...quotaFlags,
          },
          authenticationPortal: authenticationPortal && {
            id: team.id,
            ...authenticationPortal,
          },
        };
      }),
    );

    return teams.filter((team) => team !== null);
  },
  root: {
    name: "team",
    id: async (ctx, args) => {
      if (typeof args?.url !== "string") {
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

export const teamMemberType = fateType<TeamMemberRecord>({
  view: teamMemberDataView,
  byIds: async () => [],
});

export const teamQuotaFlagsType = fateType<TeamQuotaFlagsRecord>({
  view: teamQuotaFlagsDataView,
  byIds: async () => [],
});

export const teamAuthenticationPortalType = fateType<TeamAuthenticationPortalRecord>({
  view: teamAuthenticationPortalDataView,
  byIds: async () => [],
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

export const teamMembersPageDataView = dataView<TeamMembersPageRecord>("TeamMembersPage")({
  id: true,
  members: list(teamMemberDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type TeamMembersPage = Entity<
  typeof teamMembersPageDataView,
  "TeamMembersPage",
  { members: Array<TeamMember> }
>;

/**
 * For any member of the team.
 */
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
            ...toPage(id, result),
            members: result.data.map((member) => toTeamMemberRecord(filters.teamId, member)),
          }
        );
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "teamMembers",
    id: (_ctx, args) => argsRecordId(ZTeamMembersFiltersSchema, args),
  },
});

export type TeamMemberInviteRecord = {
  id: string;
  teamId: number;
  email: string;
  createdAt: string;
  role: TeamMemberRole;
  status: TeamMemberInviteStatus;
};

export const teamMemberInviteDataView = dataView<TeamMemberInviteRecord>("TeamMemberInvite")({
  id: true,
  teamId: true,
  email: true,
  createdAt: true,
  role: true,
  status: true,
});

export type TeamMemberInvite = Entity<typeof teamMemberInviteDataView, "TeamMemberInvite">;

export type TeamMemberInvitesPageRecord = {
  id: string;
  invites: Array<TeamMemberInviteRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const teamMemberInvitesPageDataView = dataView<TeamMemberInvitesPageRecord>(
  "TeamMemberInvitesPage",
)({
  id: true,
  invites: list(teamMemberInviteDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type TeamMemberInvitesPage = Entity<
  typeof teamMemberInvitesPageDataView,
  "TeamMemberInvitesPage",
  { invites: Array<TeamMemberInvite> }
>;

export const teamMemberInviteType = fateType<TeamMemberInviteRecord>({
  view: teamMemberInviteDataView,
  byIds: async () => [],
});

/**
 * For the team's managers.
 */
export const teamMemberInvitesPageType = fateType<TeamMemberInvitesPageRecord>({
  view: teamMemberInvitesPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseArgsRecordId(ZTeamMemberInvitesFiltersSchema, id);

        if (!filters) {
          return null;
        }

        const result = await findTeamMemberInvites({
          userId: viewer.id,
          ...filters,
        }).catch(nullWhenRefused);

        return (
          result && {
            ...toPage(id, result),
            invites: result.data.map((invite) => ({
              id: invite.id,
              teamId: invite.teamId,
              email: invite.email,
              createdAt: invite.createdAt.toISOString(),
              role: invite.role,
              status: invite.status,
            })),
          }
        );
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "teamMemberInvites",
    id: (_ctx, args) => argsRecordId(ZTeamMemberInvitesFiltersSchema, args),
  },
});

/**
 * The team that sent an invite, as its invitee sees it before joining.
 */
export type InvitingTeamRecord = {
  id: number;
  name: string;
  url: string;
  avatarImageId: string | null;
};

export const invitingTeamDataView = dataView<InvitingTeamRecord>("InvitingTeam")({
  id: true,
  name: true,
  url: true,
  avatarImageId: true,
});

export type InvitingTeam = Entity<typeof invitingTeamDataView, "InvitingTeam">;

/**
 * An invite sent to the viewer's email, with the token they accept or decline it with.
 */
export type TeamInvitationRecord = {
  id: string;
  email: string;
  createdAt: string;
  token: string;
  team: InvitingTeamRecord;
};

export const teamInvitationDataView = dataView<TeamInvitationRecord>("TeamInvitation")({
  id: true,
  email: true,
  createdAt: true,
  token: true,
  team: invitingTeamDataView,
});

export type TeamInvitation = Entity<
  typeof teamInvitationDataView,
  "TeamInvitation",
  { team: InvitingTeam }
>;

export type TeamInvitationsRecord = {
  id: string;
  invitations: Array<TeamInvitationRecord>;
};

export const teamInvitationsDataView = dataView<TeamInvitationsRecord>("TeamInvitations")({
  id: true,
  invitations: list(teamInvitationDataView),
});

export type TeamInvitations = Entity<
  typeof teamInvitationsDataView,
  "TeamInvitations",
  { invitations: Array<TeamInvitation> }
>;

export const invitingTeamType = fateType<InvitingTeamRecord>({
  view: invitingTeamDataView,
  byIds: async () => [],
});

export const teamInvitationType = fateType<TeamInvitationRecord>({
  view: teamInvitationDataView,
  byIds: async () => [],
});

/**
 * The invites sent to the viewer's own email.
 */
export const teamInvitationsType = fateType<TeamInvitationsRecord>({
  view: teamInvitationsDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const lists = await Promise.all(
      ids.map(async (id) => {
        const filters = parseArgsRecordId(ZTeamInvitationsFiltersSchema, id);

        if (!filters) {
          return null;
        }

        const invites = await getTeamMemberInvitesForEmail({
          email: viewer.email,
          status: filters.status,
        });

        return {
          id,
          invitations: invites.map((invite) => ({
            id: invite.id,
            email: invite.email,
            createdAt: invite.createdAt.toISOString(),
            token: invite.token,
            team: {
              id: invite.team.id,
              name: invite.team.name,
              url: invite.team.url,
              avatarImageId: invite.team.avatarImageId,
            },
          })),
        };
      }),
    );

    return lists.filter((list) => list !== null);
  },
  root: {
    name: "teamInvitations",
    id: (_ctx, args) => argsRecordId(ZTeamInvitationsFiltersSchema, args),
  },
});

/**
 * A team as the viewer's teams table lists it.
 */
export type TeamSummaryRecord = {
  id: number;
  name: string;
  url: string;
  type: TeamType;
  ownerUserId: number;
  avatarImageId: string | null;
  createdAt: string;
  currentTeamRole: TeamMemberRole;
};

export const teamSummaryDataView = dataView<TeamSummaryRecord>("TeamSummary")({
  id: true,
  name: true,
  url: true,
  type: true,
  ownerUserId: true,
  avatarImageId: true,
  createdAt: true,
  currentTeamRole: true,
});

export type TeamSummary = Entity<typeof teamSummaryDataView, "TeamSummary">;

export type TeamsPageRecord = {
  id: string;
  teams: Array<TeamSummaryRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const teamsPageDataView = dataView<TeamsPageRecord>("TeamsPage")({
  id: true,
  teams: list(teamSummaryDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type TeamsPage = Entity<
  typeof teamsPageDataView,
  "TeamsPage",
  { teams: Array<TeamSummary> }
>;

export const teamSummaryType = fateType<TeamSummaryRecord>({
  view: teamSummaryDataView,
  byIds: async () => [],
});

/**
 * A page of the teams the viewer belongs to, keyed by its filters.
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
          ...toPage(id, result),
          teams: result.data.map((team) => ({
            id: team.id,
            name: team.name,
            url: team.url,
            type: team.type,
            ownerUserId: team.ownerUserId,
            avatarImageId: team.avatarImageId,
            createdAt: team.createdAt.toISOString(),
            currentTeamRole: team.currentTeamRole,
          })),
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "teams",
    id: (_ctx, args) => argsRecordId(ZTeamsFiltersSchema, args),
  },
});

export const toTeamRecord = (team: Awaited<ReturnType<typeof getTeam>>): TeamRecord => {
  const { id: _settingsId, ...teamSettings } = team.teamSettings;

  return {
    id: team.id,
    name: team.name,
    url: team.url,
    type: team.type,
    ownerUserId: team.ownerUserId,
    avatarImageId: team.avatarImageId,
    createdAt: team.createdAt.toISOString(),
    currentTeamRole: team.currentTeamRole,
    teamSettings: JSON.stringify(teamSettings),
    webhooks: [],
    members: [],
    quotaFlags: null,
    authenticationPortal: null,
  };
};

const toTeamMemberRecord = (
  teamId: number,
  member: {
    id: string;
    userId: number;
    teamRole: TeamMemberRole;
    email: string;
    name: string | null;
    avatarImageId: string | null;
    createdAt: Date;
  },
): TeamMemberRecord => ({
  id: member.id,
  teamId,
  userId: member.userId,
  teamRole: member.teamRole,
  email: member.email,
  name: member.name,
  avatarImageId: member.avatarImageId,
  createdAt: member.createdAt.toISOString(),
});

const toPage = (
  id: string,
  result: {
    count: number;
    currentPage: number;
    perPage: number;
    totalPages: number;
  },
) => ({
  id,
  count: result.count,
  currentPage: result.currentPage,
  perPage: result.perPage,
  totalPages: result.totalPages,
});

export default [
  teamType,
  teamMemberType,
  teamQuotaFlagsType,
  teamAuthenticationPortalType,
  teamMembersPageType,
  teamMemberInviteType,
  teamMemberInvitesPageType,
  invitingTeamType,
  teamInvitationType,
  teamInvitationsType,
  teamSummaryType,
  teamsPageType,
];
