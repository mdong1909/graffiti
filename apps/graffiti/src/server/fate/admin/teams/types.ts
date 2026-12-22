import type { TeamMemberInviteStatus, TeamMemberRole, TeamType } from "@graffiti/db/enums";
import { findAdminTeams } from "@graffiti/lib/server-only/admin/find-admin-teams";
import { findSubscriptionClaims } from "@graffiti/lib/server-only/admin/find-subscription-claims";
import { findTeamStats } from "@graffiti/lib/server-only/admin/find-team-stats";
import { getAdminTeam } from "@graffiti/lib/server-only/admin/get-admin-team";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { nullWhenNotFound } from "../../errors";
import { adminType } from "../guard";
import { adminTeamsPageId, subscriptionClaimsPageId, teamStatsPageId } from "./page-ids";

export type AdminTeamRowRecord = {
  id: number;
  name: string;
  url: string;
  type: TeamType;
  /**
   * ISO time.
   */
  createdAt: string;
  ownerId: number;
  ownerName: string | null;
  ownerEmail: string;
};

export const adminTeamRowDataView = dataView<AdminTeamRowRecord>("AdminTeamRow")({
  id: true,
  name: true,
  url: true,
  type: true,
  createdAt: true,
  ownerId: true,
  ownerName: true,
  ownerEmail: true,
});

export type AdminTeamRow = Entity<typeof adminTeamRowDataView, "AdminTeamRow">;

export type AdminTeamsPageRecord = {
  id: string;
  teams: Array<AdminTeamRowRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const adminTeamsPageDataView = dataView<AdminTeamsPageRecord>("AdminTeamsPage")({
  id: true,
  teams: list(adminTeamRowDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminTeamsPage = Entity<
  typeof adminTeamsPageDataView,
  "AdminTeamsPage",
  { teams: Array<AdminTeamRow> }
>;

export type AdminTeamMemberRecord = {
  id: string;
  userId: number;
  createdAt: string;
  userName: string | null;
  userEmail: string;
  teamRole: TeamMemberRole;
};

export const adminTeamMemberDataView = dataView<AdminTeamMemberRecord>("AdminTeamMember")({
  id: true,
  userId: true,
  createdAt: true,
  userName: true,
  userEmail: true,
  teamRole: true,
});

export type AdminTeamMember = Entity<typeof adminTeamMemberDataView, "AdminTeamMember">;

export type AdminTeamInviteRecord = {
  id: string;
  email: string;
  createdAt: string;
  role: TeamMemberRole;
  status: TeamMemberInviteStatus;
};

export const adminTeamInviteDataView = dataView<AdminTeamInviteRecord>("AdminTeamInvite")({
  id: true,
  email: true,
  createdAt: true,
  role: true,
  status: true,
});

export type AdminTeamInvite = Entity<typeof adminTeamInviteDataView, "AdminTeamInvite">;

/**
 * A team as the admin page shows it. The claim, the settings and the monthly stats are JSON text: fate would read
 * their nested objects and arrays as records, and they have no ids of their own here.
 */
export type AdminTeamRecord = {
  id: number;
  name: string;
  url: string;
  type: TeamType;
  ownerUserId: number;
  createdAt: string;
  /**
   * The team's claim without its timestamps, as JSON.
   */
  teamClaim: string;
  teamGlobalSettings: string;
  /**
   * Its monthly usage, newest period first, as JSON.
   */
  monthlyStats: string;
  teamEmail: string | null;
  teamEmailName: string | null;
  members: Array<AdminTeamMemberRecord>;
  pendingInvites: Array<AdminTeamInviteRecord>;
};

export const adminTeamDataView = dataView<AdminTeamRecord>("AdminTeam")({
  id: true,
  name: true,
  url: true,
  type: true,
  ownerUserId: true,
  createdAt: true,
  teamClaim: true,
  teamGlobalSettings: true,
  monthlyStats: true,
  teamEmail: true,
  teamEmailName: true,
  members: list(adminTeamMemberDataView),
  pendingInvites: list(adminTeamInviteDataView),
});

export type AdminTeam = Entity<
  typeof adminTeamDataView,
  "AdminTeam",
  {
    members: Array<AdminTeamMember>;
    pendingInvites: Array<AdminTeamInvite>;
  }
>;

export type TeamStatRecord = {
  id: string;
  teamId: number;
  teamName: string;
  originalClaimId: string | null;
  period: string;
  documentCount: number;
  emailCount: number;
  apiCount: number;
  emailReports: number;
  documentQuota: number | null;
  emailQuota: number | null;
  apiQuota: number | null;
  totalCount: number;
};

export const teamStatDataView = dataView<TeamStatRecord>("TeamStat")({
  id: true,
  teamId: true,
  teamName: true,
  originalClaimId: true,
  period: true,
  documentCount: true,
  emailCount: true,
  apiCount: true,
  emailReports: true,
  documentQuota: true,
  emailQuota: true,
  apiQuota: true,
  totalCount: true,
});

export type TeamStat = Entity<typeof teamStatDataView, "TeamStat">;

export type TeamStatsPageRecord = {
  id: string;
  stats: Array<TeamStatRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const teamStatsPageDataView = dataView<TeamStatsPageRecord>("TeamStatsPage")({
  id: true,
  stats: list(teamStatDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type TeamStatsPage = Entity<
  typeof teamStatsPageDataView,
  "TeamStatsPage",
  { stats: Array<TeamStat> }
>;

/**
 * A subscription claim. Flags and rate limits are JSON text.
 */
export type SubscriptionClaimRecord = {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  locked: boolean;
  memberCount: number;
  envelopeItemCount: number;
  recipientCount: number;
  envelopeContentCount: number;
  envelopeContentImageCount: number;
  flags: string;
  documentRateLimits: string;
  documentQuota: number | null;
  emailRateLimits: string;
  emailQuota: number | null;
  apiRateLimits: string;
  apiQuota: number | null;
};

export const subscriptionClaimDataView = dataView<SubscriptionClaimRecord>("SubscriptionClaim")({
  id: true,
  createdAt: true,
  updatedAt: true,
  name: true,
  locked: true,
  memberCount: true,
  envelopeItemCount: true,
  recipientCount: true,
  envelopeContentCount: true,
  envelopeContentImageCount: true,
  flags: true,
  documentRateLimits: true,
  documentQuota: true,
  emailRateLimits: true,
  emailQuota: true,
  apiRateLimits: true,
  apiQuota: true,
});

export type SubscriptionClaim = Entity<typeof subscriptionClaimDataView, "SubscriptionClaim">;

export type SubscriptionClaimsPageRecord = {
  id: string;
  claims: Array<SubscriptionClaimRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const subscriptionClaimsPageDataView = dataView<SubscriptionClaimsPageRecord>(
  "SubscriptionClaimsPage",
)({
  id: true,
  claims: list(subscriptionClaimDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type SubscriptionClaimsPage = Entity<
  typeof subscriptionClaimsPageDataView,
  "SubscriptionClaimsPage",
  { claims: Array<SubscriptionClaim> }
>;

export const adminTeamRowType = adminType<AdminTeamRowRecord>({
  view: adminTeamRowDataView,
  byIds: async () => [],
});

export const adminTeamsPageType = adminType<AdminTeamsPageRecord>({
  view: adminTeamsPageDataView,
  byIds: async ({ ids }) =>
    await loadPages(ids, adminTeamsPageId.parse, async (id, filters) => {
      const result = await findAdminTeams(filters);

      return {
        id,
        teams: result.data.map((row) => ({
          id: row.id,
          name: row.name,
          url: row.url,
          type: row.type,
          createdAt: row.createdAt.toISOString(),
          ownerId: row.owner.id,
          ownerName: row.owner.name,
          ownerEmail: row.owner.email,
        })),
        count: result.count,
        currentPage: result.currentPage,
        perPage: result.perPage,
        totalPages: result.totalPages,
      };
    }),
  root: {
    name: "adminTeams",
    id: (_ctx, args) => adminTeamsPageId.fromArgs(args),
  },
});

export const adminTeamMemberType = adminType<AdminTeamMemberRecord>({
  view: adminTeamMemberDataView,
  byIds: async () => [],
});

export const adminTeamInviteType = adminType<AdminTeamInviteRecord>({
  view: adminTeamInviteDataView,
  byIds: async () => [],
});

/**
 * Any team, by id, for admins.
 */
export const adminTeamType = adminType<AdminTeamRecord>({
  view: adminTeamDataView,
  byIds: async ({ ids }) => {
    const teams = await Promise.all(ids.map(async (id) => await loadAdminTeamRecord(Number(id))));

    return teams.filter((team) => team !== null);
  },
  root: {
    name: "adminTeam",
    id: (_ctx, args) => (typeof args?.id === "number" ? String(args.id) : null),
  },
});

export const teamStatType = adminType<TeamStatRecord>({
  view: teamStatDataView,
  byIds: async () => [],
});

export const teamStatsPageType = adminType<TeamStatsPageRecord>({
  view: teamStatsPageDataView,
  byIds: async ({ ids }) =>
    await loadPages(ids, teamStatsPageId.parse, async (id, filters) => {
      const result = await findTeamStats(filters);

      return {
        id,
        stats: result.data,
        count: result.count,
        currentPage: result.currentPage,
        perPage: result.perPage,
        totalPages: result.totalPages,
      };
    }),
  root: {
    name: "adminTeamStats",
    id: (_ctx, args) => teamStatsPageId.fromArgs(args),
  },
});

export const subscriptionClaimType = adminType<SubscriptionClaimRecord>({
  view: subscriptionClaimDataView,
  byIds: async () => [],
});

export const subscriptionClaimsPageType = adminType<SubscriptionClaimsPageRecord>({
  view: subscriptionClaimsPageDataView,
  byIds: async ({ ids }) =>
    await loadPages(ids, subscriptionClaimsPageId.parse, async (id, filters) => {
      const result = await findSubscriptionClaims(filters);

      return {
        id,
        claims: result.data.map(toSubscriptionClaimRecord),
        count: result.count,
        currentPage: result.currentPage,
        perPage: result.perPage,
        totalPages: result.totalPages,
      };
    }),
  root: {
    name: "subscriptionClaims",
    id: (_ctx, args) => subscriptionClaimsPageId.fromArgs(args),
  },
});

export const loadAdminTeamRecord = async (teamId: number): Promise<AdminTeamRecord | null> => {
  if (!Number.isInteger(teamId) || teamId < 1) {
    return null;
  }

  const team = await getAdminTeam({
    teamId,
  }).catch(nullWhenNotFound);

  if (!team) {
    return null;
  }

  const { createdAt: _claimCreatedAt, updatedAt: _claimUpdatedAt, ...teamClaim } = team.teamClaim;

  return {
    id: team.id,
    name: team.name,
    url: team.url,
    type: team.type,
    ownerUserId: team.ownerUserId,
    createdAt: team.createdAt.toISOString(),
    teamClaim: JSON.stringify(teamClaim),
    teamGlobalSettings: JSON.stringify(team.teamGlobalSettings),
    monthlyStats: JSON.stringify(
      team.monthlyStats.map((stat) => ({
        period: stat.period,
        documentCount: stat.documentCount,
        emailCount: stat.emailCount,
        apiCount: stat.apiCount,
        emailReports: stat.emailReports,
      })),
    ),
    teamEmail: team.teamEmail?.email ?? null,
    teamEmailName: team.teamEmail?.name ?? null,
    members: team.teamMembers.map((member) => ({
      id: member.id,
      userId: member.userId,
      createdAt: member.createdAt.toISOString(),
      userName: member.user.name,
      userEmail: member.user.email,
      teamRole: member.role,
    })),
    pendingInvites: team.pendingInvites.map((invite) => ({
      id: invite.id,
      email: invite.email,
      createdAt: invite.createdAt.toISOString(),
      role: invite.role,
      status: invite.status,
    })),
  };
};

export const toSubscriptionClaimRecord = (claim: {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  locked: boolean;
  memberCount: number;
  envelopeItemCount: number;
  recipientCount: number;
  envelopeContentCount: number;
  envelopeContentImageCount: number;
  flags: unknown;
  documentRateLimits: unknown;
  documentQuota: number | null;
  emailRateLimits: unknown;
  emailQuota: number | null;
  apiRateLimits: unknown;
  apiQuota: number | null;
}): SubscriptionClaimRecord => ({
  id: claim.id,
  createdAt: claim.createdAt.toISOString(),
  updatedAt: claim.updatedAt.toISOString(),
  name: claim.name,
  locked: claim.locked,
  memberCount: claim.memberCount,
  envelopeItemCount: claim.envelopeItemCount,
  recipientCount: claim.recipientCount,
  envelopeContentCount: claim.envelopeContentCount,
  envelopeContentImageCount: claim.envelopeContentImageCount,
  flags: JSON.stringify(claim.flags),
  documentRateLimits: JSON.stringify(claim.documentRateLimits),
  documentQuota: claim.documentQuota,
  emailRateLimits: JSON.stringify(claim.emailRateLimits),
  emailQuota: claim.emailQuota,
  apiRateLimits: JSON.stringify(claim.apiRateLimits),
  apiQuota: claim.apiQuota,
});

const loadPages = async <Filters, Page>(
  ids: Array<string>,
  parse: (id: string) => Filters | null,
  load: (id: string, filters: Filters) => Promise<Page>,
): Promise<Array<Page>> => {
  const pages = await Promise.all(
    ids.map(async (id) => {
      const filters = parse(id);

      return filters ? await load(id, filters) : null;
    }),
  );

  return pages.filter((page) => page !== null);
};

export default [
  adminTeamRowType,
  adminTeamsPageType,
  adminTeamMemberType,
  adminTeamInviteType,
  adminTeamType,
  teamStatType,
  teamStatsPageType,
  subscriptionClaimType,
  subscriptionClaimsPageType,
];
