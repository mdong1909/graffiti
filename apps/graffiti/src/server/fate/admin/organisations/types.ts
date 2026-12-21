import type { OrganisationMemberInviteStatus, OrganisationMemberRole, TeamMemberRole } from '@graffiti/db/enums';
import { findAdminOrganisations } from '@graffiti/lib/server-only/admin/find-admin-organisations';
import { findOrganisationStats } from '@graffiti/lib/server-only/admin/find-organisation-stats';
import { findSubscriptionClaims } from '@graffiti/lib/server-only/admin/find-subscription-claims';
import { getAdminOrganisation } from '@graffiti/lib/server-only/admin/get-admin-organisation';
import { getAdminTeam } from '@graffiti/lib/server-only/admin/get-admin-team';
import { getHighestOrganisationRoleInGroup } from '@graffiti/lib/utils/organisations';
import { dataView, list } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import { nullWhenNotFound } from '../../errors';
import { adminType } from '../guard';
import { adminOrganisationsPageId, organisationStatsPageId, subscriptionClaimsPageId } from './page-ids';

export type AdminOrganisationRowRecord = {
  id: string;
  name: string;
  url: string;
  /**
   * ISO time.
   */
  createdAt: string;
  ownerId: number;
  ownerName: string | null;
  ownerEmail: string;
};

export const adminOrganisationRowDataView = dataView<AdminOrganisationRowRecord>('AdminOrganisationRow')({
  id: true,
  name: true,
  url: true,
  createdAt: true,
  ownerId: true,
  ownerName: true,
  ownerEmail: true,
});

export type AdminOrganisationRow = Entity<typeof adminOrganisationRowDataView, 'AdminOrganisationRow'>;

export type AdminOrganisationsPageRecord = {
  id: string;
  organisations: Array<AdminOrganisationRowRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const adminOrganisationsPageDataView = dataView<AdminOrganisationsPageRecord>('AdminOrganisationsPage')({
  id: true,
  organisations: list(adminOrganisationRowDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminOrganisationsPage = Entity<
  typeof adminOrganisationsPageDataView,
  'AdminOrganisationsPage',
  { organisations: Array<AdminOrganisationRow> }
>;

export type AdminOrganisationMemberRecord = {
  id: string;
  userId: number;
  createdAt: string;
  userName: string | null;
  userEmail: string;
  /**
   * Their highest role through the organisation's groups.
   */
  organisationRole: OrganisationMemberRole;
};

export const adminOrganisationMemberDataView = dataView<AdminOrganisationMemberRecord>('AdminOrganisationMember')({
  id: true,
  userId: true,
  createdAt: true,
  userName: true,
  userEmail: true,
  organisationRole: true,
});

export type AdminOrganisationMember = Entity<typeof adminOrganisationMemberDataView, 'AdminOrganisationMember'>;

export type AdminOrganisationTeamRecord = {
  id: number;
  name: string;
  url: string;
  createdAt: string;
};

export const adminOrganisationTeamDataView = dataView<AdminOrganisationTeamRecord>('AdminOrganisationTeam')({
  id: true,
  name: true,
  url: true,
  createdAt: true,
});

export type AdminOrganisationTeam = Entity<typeof adminOrganisationTeamDataView, 'AdminOrganisationTeam'>;

/**
 * An organisation as the admin page shows it. The claim, the global settings and the monthly stats are JSON text:
 * fate would read their nested objects and arrays as records, and they have no ids of their own here.
 */
export type AdminOrganisationRecord = {
  id: string;
  name: string;
  url: string;
  ownerUserId: number;
  createdAt: string;
  /**
   * The organisation's claim without its timestamps, as JSON.
   */
  organisationClaim: string;
  organisationGlobalSettings: string;
  /**
   * Its monthly usage, newest period first, as JSON.
   */
  monthlyStats: string;
  members: Array<AdminOrganisationMemberRecord>;
  teams: Array<AdminOrganisationTeamRecord>;
};

export const adminOrganisationDataView = dataView<AdminOrganisationRecord>('AdminOrganisation')({
  id: true,
  name: true,
  url: true,
  ownerUserId: true,
  createdAt: true,
  organisationClaim: true,
  organisationGlobalSettings: true,
  monthlyStats: true,
  members: list(adminOrganisationMemberDataView),
  teams: list(adminOrganisationTeamDataView),
});

export type AdminOrganisation = Entity<
  typeof adminOrganisationDataView,
  'AdminOrganisation',
  {
    members: Array<AdminOrganisationMember>;
    teams: Array<AdminOrganisationTeam>;
  }
>;

export type AdminTeamMemberRecord = {
  /**
   * `${teamId}:${memberId}`: a member's role differs per team, so the record is one membership, not the member.
   */
  id: string;
  memberId: string;
  userId: number;
  createdAt: string;
  userName: string | null;
  userEmail: string;
  teamRole: TeamMemberRole;
  organisationRole: OrganisationMemberRole;
};

export const adminTeamMemberDataView = dataView<AdminTeamMemberRecord>('AdminTeamMember')({
  id: true,
  memberId: true,
  userId: true,
  createdAt: true,
  userName: true,
  userEmail: true,
  teamRole: true,
  organisationRole: true,
});

export type AdminTeamMember = Entity<typeof adminTeamMemberDataView, 'AdminTeamMember'>;

export type AdminTeamInviteRecord = {
  id: string;
  email: string;
  createdAt: string;
  organisationRole: OrganisationMemberRole;
  status: OrganisationMemberInviteStatus;
};

export const adminTeamInviteDataView = dataView<AdminTeamInviteRecord>('AdminTeamInvite')({
  id: true,
  email: true,
  createdAt: true,
  organisationRole: true,
  status: true,
});

export type AdminTeamInvite = Entity<typeof adminTeamInviteDataView, 'AdminTeamInvite'>;

/**
 * A team as the admin page shows it. Settings are JSON text, as on `AdminOrganisation`.
 */
export type AdminTeamRecord = {
  id: number;
  name: string;
  url: string;
  createdAt: string;
  organisationId: string;
  organisationOwnerUserId: number;
  organisationGlobalSettings: string;
  /**
   * JSON, or null when the team has none.
   */
  teamGlobalSettings: string | null;
  teamEmail: string | null;
  teamEmailName: string | null;
  memberCount: number;
  teamMembers: Array<AdminTeamMemberRecord>;
  /**
   * Pending invites to the team's organisation: invites have no team.
   */
  pendingInvites: Array<AdminTeamInviteRecord>;
};

export const adminTeamDataView = dataView<AdminTeamRecord>('AdminTeam')({
  id: true,
  name: true,
  url: true,
  createdAt: true,
  organisationId: true,
  organisationOwnerUserId: true,
  organisationGlobalSettings: true,
  teamGlobalSettings: true,
  teamEmail: true,
  teamEmailName: true,
  memberCount: true,
  teamMembers: list(adminTeamMemberDataView),
  pendingInvites: list(adminTeamInviteDataView),
});

export type AdminTeam = Entity<
  typeof adminTeamDataView,
  'AdminTeam',
  {
    teamMembers: Array<AdminTeamMember>;
    pendingInvites: Array<AdminTeamInvite>;
  }
>;

export type OrganisationStatRecord = {
  id: string;
  organisationId: string;
  organisationName: string;
  originalClaimId: string | null;
  period: string;
  documentCount: number;
  emailCount: number;
  apiCount: number;
  emailReports: number;
  teamCount: number;
  documentQuota: number | null;
  emailQuota: number | null;
  apiQuota: number | null;
  totalCount: number;
};

export const organisationStatDataView = dataView<OrganisationStatRecord>('OrganisationStat')({
  id: true,
  organisationId: true,
  organisationName: true,
  originalClaimId: true,
  period: true,
  documentCount: true,
  emailCount: true,
  apiCount: true,
  emailReports: true,
  teamCount: true,
  documentQuota: true,
  emailQuota: true,
  apiQuota: true,
  totalCount: true,
});

export type OrganisationStat = Entity<typeof organisationStatDataView, 'OrganisationStat'>;

export type OrganisationStatsPageRecord = {
  id: string;
  stats: Array<OrganisationStatRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const organisationStatsPageDataView = dataView<OrganisationStatsPageRecord>('OrganisationStatsPage')({
  id: true,
  stats: list(organisationStatDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type OrganisationStatsPage = Entity<
  typeof organisationStatsPageDataView,
  'OrganisationStatsPage',
  { stats: Array<OrganisationStat> }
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
  teamCount: number;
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

export const subscriptionClaimDataView = dataView<SubscriptionClaimRecord>('SubscriptionClaim')({
  id: true,
  createdAt: true,
  updatedAt: true,
  name: true,
  locked: true,
  teamCount: true,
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

export type SubscriptionClaim = Entity<typeof subscriptionClaimDataView, 'SubscriptionClaim'>;

export type SubscriptionClaimsPageRecord = {
  id: string;
  claims: Array<SubscriptionClaimRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const subscriptionClaimsPageDataView = dataView<SubscriptionClaimsPageRecord>('SubscriptionClaimsPage')({
  id: true,
  claims: list(subscriptionClaimDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type SubscriptionClaimsPage = Entity<
  typeof subscriptionClaimsPageDataView,
  'SubscriptionClaimsPage',
  { claims: Array<SubscriptionClaim> }
>;

export const adminOrganisationRowType = adminType<AdminOrganisationRowRecord>({
  view: adminOrganisationRowDataView,
  byIds: async () => [],
});

export const adminOrganisationsPageType = adminType<AdminOrganisationsPageRecord>({
  view: adminOrganisationsPageDataView,
  byIds: async ({ ids }) =>
    await loadPages(ids, adminOrganisationsPageId.parse, async (id, filters) => {
      const result = await findAdminOrganisations(filters);

      return {
        id,
        organisations: result.data.map((row) => ({
          id: row.id,
          name: row.name,
          url: row.url,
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
    name: 'adminOrganisations',
    id: (_ctx, args) => adminOrganisationsPageId.fromArgs(args),
  },
});

export const adminOrganisationMemberType = adminType<AdminOrganisationMemberRecord>({
  view: adminOrganisationMemberDataView,
  byIds: async () => [],
});

export const adminOrganisationTeamType = adminType<AdminOrganisationTeamRecord>({
  view: adminOrganisationTeamDataView,
  byIds: async () => [],
});

/**
 * Any organisation, by id, for admins.
 */
export const adminOrganisationType = adminType<AdminOrganisationRecord>({
  view: adminOrganisationDataView,
  byIds: async ({ ids }) => {
    const organisations = await Promise.all(ids.map(async (id) => await loadAdminOrganisationRecord(id)));

    return organisations.filter((organisation) => organisation !== null);
  },
  root: {
    name: 'adminOrganisation',
    id: (_ctx, args) => (typeof args?.id === 'string' ? args.id : null),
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
    name: 'adminTeam',
    id: (_ctx, args) => (typeof args?.id === 'number' ? String(args.id) : null),
  },
});

export const organisationStatType = adminType<OrganisationStatRecord>({
  view: organisationStatDataView,
  byIds: async () => [],
});

export const organisationStatsPageType = adminType<OrganisationStatsPageRecord>({
  view: organisationStatsPageDataView,
  byIds: async ({ ids }) =>
    await loadPages(ids, organisationStatsPageId.parse, async (id, filters) => {
      const result = await findOrganisationStats(filters);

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
    name: 'adminOrganisationStats',
    id: (_ctx, args) => organisationStatsPageId.fromArgs(args),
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
    name: 'subscriptionClaims',
    id: (_ctx, args) => subscriptionClaimsPageId.fromArgs(args),
  },
});

export const loadAdminOrganisationRecord = async (organisationId: string): Promise<AdminOrganisationRecord | null> => {
  const organisation = await getAdminOrganisation({
    organisationId,
  }).catch(nullWhenNotFound);

  if (!organisation) {
    return null;
  }

  const {
    createdAt: _claimCreatedAt,
    updatedAt: _claimUpdatedAt,
    ...organisationClaim
  } = organisation.organisationClaim;

  return {
    id: organisation.id,
    name: organisation.name,
    url: organisation.url,
    ownerUserId: organisation.ownerUserId,
    createdAt: organisation.createdAt.toISOString(),
    organisationClaim: JSON.stringify(organisationClaim),
    organisationGlobalSettings: JSON.stringify(organisation.organisationGlobalSettings),
    monthlyStats: JSON.stringify(
      organisation.monthlyStats.map((stat) => ({
        period: stat.period,
        documentCount: stat.documentCount,
        emailCount: stat.emailCount,
        apiCount: stat.apiCount,
        emailReports: stat.emailReports,
      })),
    ),
    members: organisation.members.map((member) => ({
      id: member.id,
      userId: member.userId,
      createdAt: member.createdAt.toISOString(),
      userName: member.user.name,
      userEmail: member.user.email,
      organisationRole: getHighestOrganisationRoleInGroup(member.organisationGroupMembers.map(({ group }) => group)),
    })),
    teams: organisation.teams.map((team) => ({
      id: team.id,
      name: team.name,
      url: team.url,
      createdAt: team.createdAt.toISOString(),
    })),
  };
};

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

  return {
    id: team.id,
    name: team.name,
    url: team.url,
    createdAt: team.createdAt.toISOString(),
    organisationId: team.organisation.id,
    organisationOwnerUserId: team.organisation.ownerUserId,
    organisationGlobalSettings: JSON.stringify(team.organisation.organisationGlobalSettings),
    teamGlobalSettings: team.teamGlobalSettings ? JSON.stringify(team.teamGlobalSettings) : null,
    teamEmail: team.teamEmail?.email ?? null,
    teamEmailName: team.teamEmail?.name ?? null,
    memberCount: team.memberCount,
    teamMembers: team.teamMembers.map((member) => ({
      id: `${team.id}:${member.id}`,
      memberId: member.id,
      userId: member.userId,
      createdAt: member.createdAt.toISOString(),
      userName: member.user.name,
      userEmail: member.user.email,
      teamRole: member.teamRole,
      organisationRole: member.organisationRole,
    })),
    pendingInvites: team.pendingInvites.map((invite) => ({
      id: invite.id,
      email: invite.email,
      createdAt: invite.createdAt.toISOString(),
      organisationRole: invite.organisationRole,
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
  teamCount: number;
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
  teamCount: claim.teamCount,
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
  adminOrganisationRowType,
  adminOrganisationsPageType,
  adminOrganisationMemberType,
  adminOrganisationTeamType,
  adminOrganisationType,
  adminTeamMemberType,
  adminTeamInviteType,
  adminTeamType,
  organisationStatType,
  organisationStatsPageType,
  subscriptionClaimType,
  subscriptionClaimsPageType,
];
