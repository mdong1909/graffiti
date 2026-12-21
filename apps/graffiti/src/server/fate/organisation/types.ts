import type {
  OrganisationGroupType,
  OrganisationMemberInviteStatus,
  OrganisationMemberRole,
  OrganisationType,
  TeamMemberRole,
} from '@graffiti/db/enums';
import type { OrganisationGlobalSettings } from '@graffiti/db/types';
import { findOrganisationGroups } from '@graffiti/lib/server-only/organisation/find-organisation-groups';
import { findOrganisationMemberInvites } from '@graffiti/lib/server-only/organisation/find-organisation-member-invites';
import { findOrganisationMembers } from '@graffiti/lib/server-only/organisation/find-organisation-members';
import { getOrganisation } from '@graffiti/lib/server-only/organisation/get-organisation';
import { getOrganisationAnalyticsDocumentsOverTime } from '@graffiti/lib/server-only/organisation/get-organisation-analytics-documents-over-time';
import { getOrganisationAnalyticsOverview } from '@graffiti/lib/server-only/organisation/get-organisation-analytics-overview';
import { getOrganisationAnalyticsScope } from '@graffiti/lib/server-only/organisation/get-organisation-analytics-scope';
import { getOrganisationAnalyticsStatusBreakdown } from '@graffiti/lib/server-only/organisation/get-organisation-analytics-status-breakdown';
import { getOrganisationAnalyticsTeamActivity } from '@graffiti/lib/server-only/organisation/get-organisation-analytics-team-activity';
import { getOrganisationAuthenticationPortal } from '@graffiti/lib/server-only/organisation/get-organisation-authentication-portal';
import { getOrganisationMemberInvitesForEmail } from '@graffiti/lib/server-only/organisation/get-organisation-member-invites-for-email';
import { getOrganisationQuotaFlags } from '@graffiti/lib/server-only/organisation/get-organisation-quota-flags';
import { getOrganisationsForUser } from '@graffiti/lib/server-only/organisation/get-organisations-for-user';
import { dataView, hasNestedSelection, list } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import { requireViewer } from '../context';
import type { FateContext } from '../context';
import { fateType } from '../define';
import { nullWhenNotFound } from '../errors';
import {
  organisationAnalyticsId,
  organisationGroupsPageId,
  organisationInvitationsId,
  organisationMemberInvitesPageId,
  organisationMembersPageId,
  parseOrganisationAnalyticsId,
  parseOrganisationGroupsPageId,
  parseOrganisationInvitationsId,
  parseOrganisationMemberInvitesPageId,
  parseOrganisationMembersPageId,
} from './page-ids';

/**
 * The organisation's settings. JSON columns are JSON text: fate would read an array of objects in a record as a list
 * of records and refuse it for having no ids.
 */
export type OrganisationSettingsRecord = {
  id: string;
  documentVisibility: OrganisationGlobalSettings['documentVisibility'];
  documentLanguage: string;
  includeSenderDetails: boolean;
  includeSigningCertificate: boolean;
  includeAuditLog: boolean;
  documentTimezone: string | null;
  documentDateFormat: string;
  delegateDocumentOwnership: boolean;
  allowDocumentRejection: boolean;
  typedSignatureEnabled: boolean;
  uploadSignatureEnabled: boolean;
  drawSignatureEnabled: boolean;
  defaultRecipients: string;
  emailReplyTo: string | null;
  emailDocumentSettings: string;
  brandingEnabled: boolean;
  brandingLogo: string;
  brandingUrl: string;
  brandingCompanyDetails: string;
  brandingColors: string;
  brandingCss: string;
  envelopeExpirationPeriod: string;
  reminderSettings: string;
  aiFeaturesEnabled: boolean;
};

export const organisationSettingsDataView = dataView<OrganisationSettingsRecord>('OrganisationSettings')({
  id: true,
  documentVisibility: true,
  documentLanguage: true,
  includeSenderDetails: true,
  includeSigningCertificate: true,
  includeAuditLog: true,
  documentTimezone: true,
  documentDateFormat: true,
  delegateDocumentOwnership: true,
  allowDocumentRejection: true,
  typedSignatureEnabled: true,
  uploadSignatureEnabled: true,
  drawSignatureEnabled: true,
  defaultRecipients: true,
  emailReplyTo: true,
  emailDocumentSettings: true,
  brandingEnabled: true,
  brandingLogo: true,
  brandingUrl: true,
  brandingCompanyDetails: true,
  brandingColors: true,
  brandingCss: true,
  envelopeExpirationPeriod: true,
  reminderSettings: true,
  aiFeaturesEnabled: true,
});

export type OrganisationSettings = Entity<typeof organisationSettingsDataView, 'OrganisationSettings'>;

/**
 * Booleans only: usage counts and quota caps never reach the client. Its id is the organisation's.
 */
export type OrganisationQuotaFlagsRecord = {
  id: string;
  isDocumentQuotaExceeded: boolean;
  isEmailQuotaExceeded: boolean;
  isApiQuotaExceeded: boolean;
  isDocumentQuotaNearing: boolean;
  isEmailQuotaNearing: boolean;
  isApiQuotaNearing: boolean;
};

export const organisationQuotaFlagsDataView = dataView<OrganisationQuotaFlagsRecord>('OrganisationQuotaFlags')({
  id: true,
  isDocumentQuotaExceeded: true,
  isEmailQuotaExceeded: true,
  isApiQuotaExceeded: true,
  isDocumentQuotaNearing: true,
  isEmailQuotaNearing: true,
  isApiQuotaNearing: true,
});

export type OrganisationQuotaFlags = Entity<typeof organisationQuotaFlagsDataView, 'OrganisationQuotaFlags'>;

/**
 * The organisation's SSO portal, without its client secret. Its id is the organisation's.
 */
export type OrganisationAuthenticationPortalRecord = {
  id: string;
  defaultOrganisationRole: OrganisationMemberRole;
  enabled: boolean;
  clientId: string;
  wellKnownUrl: string;
  autoProvisionUsers: boolean;
  allowedDomains: Array<string>;
  allowPersonalOrganisations: boolean;
  clientSecretProvided: boolean;
};

export const organisationAuthenticationPortalDataView = dataView<OrganisationAuthenticationPortalRecord>(
  'OrganisationAuthenticationPortal',
)({
  id: true,
  defaultOrganisationRole: true,
  enabled: true,
  clientId: true,
  wellKnownUrl: true,
  autoProvisionUsers: true,
  allowedDomains: true,
  allowPersonalOrganisations: true,
  clientSecretProvided: true,
});

export type OrganisationAuthenticationPortal = Entity<
  typeof organisationAuthenticationPortalDataView,
  'OrganisationAuthenticationPortal'
>;

export type OrganisationRecord = {
  id: string;
  name: string;
  url: string;
  type: OrganisationType;
  avatarImageId: string | null;
  ownerUserId: number;
  /**
   * ISO time.
   */
  createdAt: string;
  /**
   * The viewer's highest role in it.
   */
  currentOrganisationRole: OrganisationMemberRole;
  /**
   * Shown to any member.
   */
  settings: OrganisationSettingsRecord | null;
  quotaFlags: OrganisationQuotaFlagsRecord | null;
  /**
   * Null unless the viewer can manage the organisation and its claim allows a portal.
   */
  authenticationPortal: OrganisationAuthenticationPortalRecord | null;
};

export const organisationDataView = dataView<OrganisationRecord>('Organisation')({
  id: true,
  name: true,
  url: true,
  type: true,
  avatarImageId: true,
  ownerUserId: true,
  createdAt: true,
  currentOrganisationRole: true,
  settings: organisationSettingsDataView,
  quotaFlags: organisationQuotaFlagsDataView,
  authenticationPortal: organisationAuthenticationPortalDataView,
});

export type Organisation = Entity<
  typeof organisationDataView,
  'Organisation',
  {
    settings: OrganisationSettings | null;
    quotaFlags: OrganisationQuotaFlags | null;
    authenticationPortal: OrganisationAuthenticationPortal | null;
  }
>;

/**
 * Every organisation the viewer belongs to. Its id is the viewer's.
 */
export type OrganisationListRecord = {
  id: string;
  organisations: Array<OrganisationRecord>;
};

export const organisationListDataView = dataView<OrganisationListRecord>('OrganisationList')({
  id: true,
  organisations: list(organisationDataView),
});

export type OrganisationList = Entity<
  typeof organisationListDataView,
  'OrganisationList',
  { organisations: Array<Organisation> }
>;

export type OrganisationMemberGroupRecord = {
  id: string;
  type: OrganisationGroupType;
  organisationRole: OrganisationMemberRole;
};

export const organisationMemberGroupDataView = dataView<OrganisationMemberGroupRecord>('OrganisationMemberGroup')({
  id: true,
  type: true,
  organisationRole: true,
});

export type OrganisationMemberGroup = Entity<typeof organisationMemberGroupDataView, 'OrganisationMemberGroup'>;

export type OrganisationMemberRecord = {
  id: string;
  userId: number;
  email: string;
  name: string;
  avatarImageId: string | null;
  createdAt: string;
  currentOrganisationRole: OrganisationMemberRole;
  groups: Array<OrganisationMemberGroupRecord>;
};

export const organisationMemberDataView = dataView<OrganisationMemberRecord>('OrganisationMember')({
  id: true,
  userId: true,
  email: true,
  name: true,
  avatarImageId: true,
  createdAt: true,
  currentOrganisationRole: true,
  groups: list(organisationMemberGroupDataView),
});

export type OrganisationMember = Entity<
  typeof organisationMemberDataView,
  'OrganisationMember',
  { groups: Array<OrganisationMemberGroup> }
>;

/**
 * A page of an organisation's members as the members table pages them, keyed by the filters that made it.
 */
export type OrganisationMembersPageRecord = {
  id: string;
  members: Array<OrganisationMemberRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const organisationMembersPageDataView = dataView<OrganisationMembersPageRecord>('OrganisationMembersPage')({
  id: true,
  members: list(organisationMemberDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type OrganisationMembersPage = Entity<
  typeof organisationMembersPageDataView,
  'OrganisationMembersPage',
  { members: Array<OrganisationMember> }
>;

export type OrganisationMemberInviteRecord = {
  id: string;
  organisationId: string;
  email: string;
  createdAt: string;
  organisationRole: OrganisationMemberRole;
  status: OrganisationMemberInviteStatus;
};

export const organisationMemberInviteDataView = dataView<OrganisationMemberInviteRecord>('OrganisationMemberInvite')({
  id: true,
  organisationId: true,
  email: true,
  createdAt: true,
  organisationRole: true,
  status: true,
});

export type OrganisationMemberInvite = Entity<typeof organisationMemberInviteDataView, 'OrganisationMemberInvite'>;

export type OrganisationMemberInvitesPageRecord = {
  id: string;
  invites: Array<OrganisationMemberInviteRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const organisationMemberInvitesPageDataView = dataView<OrganisationMemberInvitesPageRecord>(
  'OrganisationMemberInvitesPage',
)({
  id: true,
  invites: list(organisationMemberInviteDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type OrganisationMemberInvitesPage = Entity<
  typeof organisationMemberInvitesPageDataView,
  'OrganisationMemberInvitesPage',
  { invites: Array<OrganisationMemberInvite> }
>;

export type OrganisationGroupMemberRecord = {
  /**
   * The organisation member's id.
   */
  id: string;
  userId: number;
  name: string;
  email: string;
  avatarImageId: string | null;
};

export const organisationGroupMemberDataView = dataView<OrganisationGroupMemberRecord>('OrganisationGroupMember')({
  id: true,
  userId: true,
  name: true,
  email: true,
  avatarImageId: true,
});

export type OrganisationGroupMember = Entity<typeof organisationGroupMemberDataView, 'OrganisationGroupMember'>;

/**
 * A team a group is attached to. Its id is the team group's, since one team can hold several groups with different
 * roles.
 */
export type OrganisationGroupTeamRecord = {
  id: string;
  teamId: number;
  name: string;
  teamRole: TeamMemberRole;
};

export const organisationGroupTeamDataView = dataView<OrganisationGroupTeamRecord>('OrganisationGroupTeam')({
  id: true,
  teamId: true,
  name: true,
  teamRole: true,
});

export type OrganisationGroupTeam = Entity<typeof organisationGroupTeamDataView, 'OrganisationGroupTeam'>;

export type OrganisationGroupRecord = {
  id: string;
  name: string | null;
  type: OrganisationGroupType;
  organisationId: string;
  organisationRole: OrganisationMemberRole;
  members: Array<OrganisationGroupMemberRecord>;
  teams: Array<OrganisationGroupTeamRecord>;
};

export const organisationGroupDataView = dataView<OrganisationGroupRecord>('OrganisationGroup')({
  id: true,
  name: true,
  type: true,
  organisationId: true,
  organisationRole: true,
  members: list(organisationGroupMemberDataView),
  teams: list(organisationGroupTeamDataView),
});

export type OrganisationGroup = Entity<
  typeof organisationGroupDataView,
  'OrganisationGroup',
  {
    members: Array<OrganisationGroupMember>;
    teams: Array<OrganisationGroupTeam>;
  }
>;

export type OrganisationGroupsPageRecord = {
  id: string;
  groups: Array<OrganisationGroupRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const organisationGroupsPageDataView = dataView<OrganisationGroupsPageRecord>('OrganisationGroupsPage')({
  id: true,
  groups: list(organisationGroupDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type OrganisationGroupsPage = Entity<
  typeof organisationGroupsPageDataView,
  'OrganisationGroupsPage',
  { groups: Array<OrganisationGroup> }
>;

/**
 * The organisation that sent an invite, as its invitee sees it before joining.
 */
export type InvitingOrganisationRecord = {
  id: string;
  name: string;
  url: string;
  avatarImageId: string | null;
};

export const invitingOrganisationDataView = dataView<InvitingOrganisationRecord>('InvitingOrganisation')({
  id: true,
  name: true,
  url: true,
  avatarImageId: true,
});

export type InvitingOrganisation = Entity<typeof invitingOrganisationDataView, 'InvitingOrganisation'>;

/**
 * An invite sent to the viewer's email, with the token they accept or decline it with.
 */
export type OrganisationInvitationRecord = {
  id: string;
  organisationId: string;
  email: string;
  createdAt: string;
  token: string;
  organisation: InvitingOrganisationRecord;
};

export const organisationInvitationDataView = dataView<OrganisationInvitationRecord>('OrganisationInvitation')({
  id: true,
  organisationId: true,
  email: true,
  createdAt: true,
  token: true,
  organisation: invitingOrganisationDataView,
});

export type OrganisationInvitation = Entity<
  typeof organisationInvitationDataView,
  'OrganisationInvitation',
  { organisation: InvitingOrganisation }
>;

export type OrganisationInvitationsRecord = {
  id: string;
  invitations: Array<OrganisationInvitationRecord>;
};

export const organisationInvitationsDataView = dataView<OrganisationInvitationsRecord>('OrganisationInvitations')({
  id: true,
  invitations: list(organisationInvitationDataView),
});

export type OrganisationInvitations = Entity<
  typeof organisationInvitationsDataView,
  'OrganisationInvitations',
  { invitations: Array<OrganisationInvitation> }
>;

/**
 * Organisation analytics for one window, for organisation admins. Each part is JSON text, loaded only when selected.
 */
export type OrganisationAnalyticsRecord = {
  id: string;
  overview: string | null;
  documentsOverTime: string | null;
  statusBreakdown: string | null;
  teamActivity: string | null;
};

export const organisationAnalyticsDataView = dataView<OrganisationAnalyticsRecord>('OrganisationAnalytics')({
  id: true,
  overview: true,
  documentsOverTime: true,
  statusBreakdown: true,
  teamActivity: true,
});

export type OrganisationAnalytics = Entity<typeof organisationAnalyticsDataView, 'OrganisationAnalytics'>;

/**
 * Organisations the viewer is a member of. Any other id loads nothing, the same as one that does not exist.
 */
export const organisationType = fateType<OrganisationRecord>({
  view: organisationDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const viewer = requireViewer(ctx);

    const organisations = await getOrganisationsForUser({
      userId: viewer.id,
      ids,
    });

    return await Promise.all(
      organisations.map(
        async (organisation) =>
          await withOrganisationDetails(ctx, toOrganisationRecord(organisation), plan.selectedPaths),
      ),
    );
  },
  root: {
    name: 'organisation',
    id: async (ctx, args) => {
      if (typeof args?.url !== 'string') {
        return null;
      }

      const [organisation] = await getOrganisationsForUser({
        userId: requireViewer(ctx).id,
        url: args.url,
      });

      return organisation?.id ?? null;
    },
  },
});

export const organisationSettingsType = fateType<OrganisationSettingsRecord>({
  view: organisationSettingsDataView,
  byIds: async () => [],
});

export const organisationQuotaFlagsType = fateType<OrganisationQuotaFlagsRecord>({
  view: organisationQuotaFlagsDataView,
  byIds: async () => [],
});

export const organisationAuthenticationPortalType = fateType<OrganisationAuthenticationPortalRecord>({
  view: organisationAuthenticationPortalDataView,
  byIds: async () => [],
});

export const organisationListType = fateType<OrganisationListRecord>({
  view: organisationListDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const viewer = requireViewer(ctx);

    if (!ids.includes(String(viewer.id))) {
      return [];
    }

    const organisations = await getOrganisationsForUser({
      userId: viewer.id,
    });

    const selected = nestedPaths(plan.selectedPaths, 'organisations');

    return [
      {
        id: String(viewer.id),
        organisations: await Promise.all(
          organisations.map(
            async (organisation) => await withOrganisationDetails(ctx, toOrganisationRecord(organisation), selected),
          ),
        ),
      },
    ];
  },
  root: {
    name: 'organisations',
    id: (ctx) => String(requireViewer(ctx).id),
  },
});

export const organisationMemberType = fateType<OrganisationMemberRecord>({
  view: organisationMemberDataView,
  byIds: async () => [],
});

export const organisationMemberGroupType = fateType<OrganisationMemberGroupRecord>({
  view: organisationMemberGroupDataView,
  byIds: async () => [],
});

/**
 * For any member of the organisation.
 */
export const organisationMembersPageType = fateType<OrganisationMembersPageRecord>({
  view: organisationMembersPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseOrganisationMembersPageId(id);

        if (!filters) {
          return null;
        }

        const result = await findOrganisationMembers({
          userId: viewer.id,
          ...filters,
        }).catch(nullWhenNotFound);

        return (
          result && {
            ...toPage(id, result),
            members: result.data.map((member) => ({
              id: member.id,
              userId: member.userId,
              email: member.email,
              name: member.name,
              avatarImageId: member.avatarImageId,
              createdAt: member.createdAt.toISOString(),
              currentOrganisationRole: member.currentOrganisationRole,
              groups: member.groups.map((group) => ({
                id: group.id,
                type: group.type,
                organisationRole: group.organisationRole,
              })),
            })),
          }
        );
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'organisationMembers',
    id: (_ctx, args) => organisationMembersPageId(args),
  },
});

export const organisationMemberInviteType = fateType<OrganisationMemberInviteRecord>({
  view: organisationMemberInviteDataView,
  byIds: async () => [],
});

/**
 * For the organisation's managers.
 */
export const organisationMemberInvitesPageType = fateType<OrganisationMemberInvitesPageRecord>({
  view: organisationMemberInvitesPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseOrganisationMemberInvitesPageId(id);

        if (!filters) {
          return null;
        }

        const result = await findOrganisationMemberInvites({
          userId: viewer.id,
          ...filters,
        }).catch(nullWhenNotFound);

        return (
          result && {
            ...toPage(id, result),
            invites: result.data.map((invite) => ({
              ...invite,
              createdAt: invite.createdAt.toISOString(),
            })),
          }
        );
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'organisationMemberInvites',
    id: (_ctx, args) => organisationMemberInvitesPageId(args),
  },
});

export const organisationGroupType = fateType<OrganisationGroupRecord>({
  view: organisationGroupDataView,
  byIds: async () => [],
});

export const organisationGroupMemberType = fateType<OrganisationGroupMemberRecord>({
  view: organisationGroupMemberDataView,
  byIds: async () => [],
});

export const organisationGroupTeamType = fateType<OrganisationGroupTeamRecord>({
  view: organisationGroupTeamDataView,
  byIds: async () => [],
});

/**
 * For any member of the organisation.
 */
export const organisationGroupsPageType = fateType<OrganisationGroupsPageRecord>({
  view: organisationGroupsPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseOrganisationGroupsPageId(id);

        if (!filters) {
          return null;
        }

        const result = await findOrganisationGroups({
          userId: viewer.id,
          ...filters,
        }).catch(nullWhenNotFound);

        return (
          result && {
            ...toPage(id, result),
            groups: result.data.map((group) => ({
              id: group.id,
              name: group.name,
              type: group.type,
              organisationId: group.organisationId,
              organisationRole: group.organisationRole,
              members: group.members,
              teams: group.teams.map((team) => ({
                id: team.teamGroupId,
                teamId: team.id,
                name: team.name,
                teamRole: team.teamRole,
              })),
            })),
          }
        );
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'organisationGroups',
    id: (_ctx, args) => organisationGroupsPageId(args),
  },
});

export const invitingOrganisationType = fateType<InvitingOrganisationRecord>({
  view: invitingOrganisationDataView,
  byIds: async () => [],
});

export const organisationInvitationType = fateType<OrganisationInvitationRecord>({
  view: organisationInvitationDataView,
  byIds: async () => [],
});

/**
 * The invites sent to the viewer's own email.
 */
export const organisationInvitationsType = fateType<OrganisationInvitationsRecord>({
  view: organisationInvitationsDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const lists = await Promise.all(
      ids.map(async (id) => {
        const filters = parseOrganisationInvitationsId(id);

        if (!filters) {
          return null;
        }

        const invites = await getOrganisationMemberInvitesForEmail({
          email: viewer.email,
          status: filters.status,
        });

        return {
          id,
          invitations: invites.map((invite) => ({
            id: invite.id,
            organisationId: invite.organisationId,
            email: invite.email,
            createdAt: invite.createdAt.toISOString(),
            token: invite.token,
            organisation: invite.organisation,
          })),
        };
      }),
    );

    return lists.filter((list) => list !== null);
  },
  root: {
    name: 'organisationInvitations',
    id: (_ctx, args) => organisationInvitationsId(args),
  },
});

/**
 * For organisation admins only. Anyone else gets the analytics scope check's `UNAUTHORIZED` refusal rather than an
 * empty answer, so a caller can tell "not allowed" from "no data".
 */
export const organisationAnalyticsType = fateType<OrganisationAnalyticsRecord>({
  view: organisationAnalyticsDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const viewer = requireViewer(ctx);

    const records = await Promise.all(
      ids.map(async (id) => {
        const filters = parseOrganisationAnalyticsId(id);

        if (!filters) {
          return null;
        }

        const options = {
          ...filters,
          userId: viewer.id,
        };

        await getOrganisationAnalyticsScope(options);

        const [overview, documentsOverTime, statusBreakdown, teamActivity] = await Promise.all([
          plan.selectedPaths.has('overview') ? getOrganisationAnalyticsOverview(options) : null,
          plan.selectedPaths.has('documentsOverTime') ? getOrganisationAnalyticsDocumentsOverTime(options) : null,
          plan.selectedPaths.has('statusBreakdown') ? getOrganisationAnalyticsStatusBreakdown(options) : null,
          plan.selectedPaths.has('teamActivity') ? getOrganisationAnalyticsTeamActivity(options) : null,
        ]);

        return {
          id,
          overview: toJsonText(overview),
          documentsOverTime: toJsonText(documentsOverTime),
          statusBreakdown: toJsonText(statusBreakdown),
          teamActivity: toJsonText(teamActivity),
        };
      }),
    );

    return records.filter((record) => record !== null);
  },
  root: {
    name: 'organisationAnalytics',
    id: (_ctx, args) => organisationAnalyticsId(args),
  },
});

const toOrganisationRecord = (
  organisation: Awaited<ReturnType<typeof getOrganisationsForUser>>[number],
): OrganisationRecord => ({
  id: organisation.id,
  name: organisation.name,
  url: organisation.url,
  type: organisation.type,
  avatarImageId: organisation.avatarImageId,
  ownerUserId: organisation.ownerUserId,
  createdAt: organisation.createdAt.toISOString(),
  currentOrganisationRole: organisation.currentOrganisationRole,
  settings: null,
  quotaFlags: null,
  authenticationPortal: null,
});

/**
 * Loads the organisation's settings, quota flags and SSO portal when the client selected them, each through the
 * library function that checks the viewer: a part the viewer may not read is null.
 */
export const withOrganisationDetails = async (
  ctx: FateContext,
  organisation: OrganisationRecord,
  selectedPaths: Iterable<string>,
): Promise<OrganisationRecord> => {
  const userId = requireViewer(ctx).id;
  const paths = [...selectedPaths];

  const [settings, quotaFlags, authenticationPortal] = await Promise.all([
    hasNestedSelection(paths, 'settings')
      ? getOrganisation({
          userId,
          organisationReference: organisation.id,
        })
          .then(({ organisationGlobalSettings }) => toOrganisationSettingsRecord(organisationGlobalSettings))
          .catch(nullWhenNotFound)
      : null,
    hasNestedSelection(paths, 'quotaFlags')
      ? getOrganisationQuotaFlags({
          userId,
          organisationId: organisation.id,
        })
          .then((flags) => ({
            id: organisation.id,
            ...flags,
          }))
          .catch(nullWhenNotFound)
      : null,
    hasNestedSelection(paths, 'authenticationPortal')
      ? getOrganisationAuthenticationPortal({
          userId,
          organisationId: organisation.id,
        })
          .then((portal) => ({
            id: organisation.id,
            ...portal,
          }))
          .catch(nullWhenNotFound)
      : null,
  ]);

  return {
    ...organisation,
    settings,
    quotaFlags,
    authenticationPortal,
  };
};

export const toOrganisationSettingsRecord = (settings: OrganisationGlobalSettings): OrganisationSettingsRecord => ({
  id: settings.id,
  documentVisibility: settings.documentVisibility,
  documentLanguage: settings.documentLanguage,
  includeSenderDetails: settings.includeSenderDetails,
  includeSigningCertificate: settings.includeSigningCertificate,
  includeAuditLog: settings.includeAuditLog,
  documentTimezone: settings.documentTimezone,
  documentDateFormat: settings.documentDateFormat,
  delegateDocumentOwnership: settings.delegateDocumentOwnership,
  allowDocumentRejection: settings.allowDocumentRejection,
  typedSignatureEnabled: settings.typedSignatureEnabled,
  uploadSignatureEnabled: settings.uploadSignatureEnabled,
  drawSignatureEnabled: settings.drawSignatureEnabled,
  defaultRecipients: JSON.stringify(settings.defaultRecipients),
  emailReplyTo: settings.emailReplyTo,
  emailDocumentSettings: JSON.stringify(settings.emailDocumentSettings),
  brandingEnabled: settings.brandingEnabled,
  brandingLogo: settings.brandingLogo,
  brandingUrl: settings.brandingUrl,
  brandingCompanyDetails: settings.brandingCompanyDetails,
  brandingColors: JSON.stringify(settings.brandingColors),
  brandingCss: settings.brandingCss,
  envelopeExpirationPeriod: JSON.stringify(settings.envelopeExpirationPeriod),
  reminderSettings: JSON.stringify(settings.reminderSettings),
  aiFeaturesEnabled: settings.aiFeaturesEnabled,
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

/**
 * The paths selected under `field`, without its prefix and with a list's `items.node` left out.
 */
const nestedPaths = (selectedPaths: Iterable<string>, field: string) =>
  [...selectedPaths].flatMap((path) => (path.startsWith(`${field}.`) ? [path.slice(field.length + 1)] : []));

const toJsonText = (value: unknown) => (value === null ? null : JSON.stringify(value));

export default [
  organisationType,
  organisationSettingsType,
  organisationQuotaFlagsType,
  organisationAuthenticationPortalType,
  organisationListType,
  organisationMemberType,
  organisationMemberGroupType,
  organisationMembersPageType,
  organisationMemberInviteType,
  organisationMemberInvitesPageType,
  organisationGroupType,
  organisationGroupMemberType,
  organisationGroupTeamType,
  organisationGroupsPageType,
  invitingOrganisationType,
  organisationInvitationType,
  organisationInvitationsType,
  organisationAnalyticsType,
];
