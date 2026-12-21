import type {
  OrganisationGroupType,
  OrganisationMemberInviteStatus,
  OrganisationMemberRole,
  TeamMemberRole,
} from '@graffiti/db/enums';
import { view } from 'react-fate';

import type {
  Organisation,
  OrganisationGroupsPage,
  OrganisationInvitations,
  OrganisationList,
  OrganisationMemberInvitesPage,
  OrganisationMembersPage,
  SavedOrganisationSettings,
} from '../../server/fate/server';

const organisationSettingsSelection = {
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
} as const;

export const OrganisationSettingsView = view<Organisation>()({
  id: true,
  settings: organisationSettingsSelection,
});

/**
 * The organisation's settings, for the organisation settings pages.
 */
export const organisationSettingsRequest = (orgUrl: string) =>
  ({
    organisation: {
      args: {
        url: orgUrl,
      },
      view: OrganisationSettingsView,
    },
  }) as const;

export const OrganisationAuthenticationPortalView = view<Organisation>()({
  id: true,
  authenticationPortal: {
    id: true,
    defaultOrganisationRole: true,
    enabled: true,
    clientId: true,
    wellKnownUrl: true,
    autoProvisionUsers: true,
    allowedDomains: true,
    allowPersonalOrganisations: true,
    clientSecretProvided: true,
  },
});

/**
 * The organisation's SSO portal: null for a viewer who cannot manage it or a claim without a portal.
 */
export const organisationAuthenticationPortalRequest = (orgUrl: string) =>
  ({
    organisation: {
      args: {
        url: orgUrl,
      },
      view: OrganisationAuthenticationPortalView,
    },
  }) as const;

export const OrganisationQuotaFlagsView = view<Organisation>()({
  id: true,
  quotaFlags: {
    id: true,
    isDocumentQuotaExceeded: true,
    isEmailQuotaExceeded: true,
    isApiQuotaExceeded: true,
    isDocumentQuotaNearing: true,
    isEmailQuotaNearing: true,
    isApiQuotaNearing: true,
  },
});

export const organisationQuotaFlagsRequest = (orgUrl: string) =>
  ({
    organisation: {
      args: {
        url: orgUrl,
      },
      view: OrganisationQuotaFlagsView,
    },
  }) as const;

/**
 * What a mutation answering with an organisation selects when the caller only needs it to succeed.
 */
export const OrganisationIdView = view<Organisation>()({
  id: true,
});

export const SavedOrganisationSettingsView = view<SavedOrganisationSettings>()({
  id: true,
  cssWarnings: true,
  settings: organisationSettingsSelection,
});

export const SavedOrganisationSettingsIdView = view<SavedOrganisationSettings>()({
  id: true,
});

export const OrganisationListView = view<OrganisationList>()({
  id: true,
  organisations: {
    items: {
      node: {
        id: true,
        name: true,
        url: true,
        avatarImageId: true,
        ownerUserId: true,
        createdAt: true,
        currentOrganisationRole: true,
      },
    },
  },
});

/**
 * Every organisation the viewer belongs to.
 */
export const organisationsRequest = () =>
  ({
    organisations: {
      view: OrganisationListView,
    },
  }) as const;

export const OrganisationInvitationsView = view<OrganisationInvitations>()({
  id: true,
  invitations: {
    items: {
      node: {
        id: true,
        token: true,
        organisation: {
          id: true,
          name: true,
          url: true,
          avatarImageId: true,
        },
      },
    },
  },
});

/**
 * The organisation invites sent to the viewer's email.
 */
export const organisationInvitationsRequest = (status: OrganisationMemberInviteStatus) =>
  ({
    organisationInvitations: {
      args: {
        status,
      },
      view: OrganisationInvitationsView,
    },
  }) as const;

export const OrganisationMembersPageView = view<OrganisationMembersPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  members: {
    items: {
      node: {
        id: true,
        userId: true,
        email: true,
        name: true,
        avatarImageId: true,
        createdAt: true,
        currentOrganisationRole: true,
        groups: {
          items: {
            node: {
              id: true,
              type: true,
              organisationRole: true,
            },
          },
        },
      },
    },
  },
});

export type TOrganisationMembersFilters = {
  organisationId: string;
  query?: string;
  page?: number;
  perPage?: number;
  excludeTeamId?: number;
};

/**
 * A page of the organisation's members, for any member of it.
 */
export const organisationMembersRequest = (filters: TOrganisationMembersFilters) =>
  ({
    organisationMembers: {
      args: filters,
      view: OrganisationMembersPageView,
    },
  }) as const;

export const OrganisationMemberInvitesPageView = view<OrganisationMemberInvitesPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  invites: {
    items: {
      node: {
        id: true,
        email: true,
        createdAt: true,
        organisationRole: true,
        status: true,
      },
    },
  },
});

export type TOrganisationMemberInvitesFilters = {
  organisationId: string;
  query?: string;
  page?: number;
  perPage?: number;
  status?: OrganisationMemberInviteStatus;
};

/**
 * A page of the organisation's invites, for its managers.
 */
export const organisationMemberInvitesRequest = (filters: TOrganisationMemberInvitesFilters) =>
  ({
    organisationMemberInvites: {
      args: filters,
      view: OrganisationMemberInvitesPageView,
    },
  }) as const;

export const OrganisationGroupsPageView = view<OrganisationGroupsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  groups: {
    items: {
      node: {
        id: true,
        name: true,
        type: true,
        organisationId: true,
        organisationRole: true,
        members: {
          items: {
            node: {
              id: true,
              userId: true,
              name: true,
              email: true,
              avatarImageId: true,
            },
          },
        },
        teams: {
          items: {
            node: {
              id: true,
              teamId: true,
              name: true,
              teamRole: true,
            },
          },
        },
      },
    },
  },
});

export type TOrganisationGroupsFilters = {
  organisationId: string;
  organisationGroupId?: string;
  organisationRoles?: Array<OrganisationMemberRole>;
  types?: Array<OrganisationGroupType>;
  query?: string;
  page?: number;
  perPage?: number;
  excludeTeamId?: number;
};

/**
 * A page of the organisation's groups, for any member of it.
 */
export const organisationGroupsRequest = (filters: TOrganisationGroupsFilters) =>
  ({
    organisationGroups: {
      args: filters,
      view: OrganisationGroupsPageView,
    },
  }) as const;

/**
 * One custom group, for its settings page: a page of one group, filtered by its id.
 */
export const organisationGroupRequest = (organisationId: string, organisationGroupId: string) =>
  organisationGroupsRequest({
    organisationId,
    organisationGroupId,
    page: 1,
    perPage: 1,
    types: ['CUSTOM'],
  });

type ListOf<Node> = {
  readonly items: ReadonlyArray<{
    readonly node: Node;
  }>;
};

type OrganisationGroupMemberNode = {
  readonly id: string;
  readonly userId: number;
  readonly name: string;
  readonly email: string;
  readonly avatarImageId: string | null;
};

type OrganisationGroupNode = {
  readonly id: string;
  readonly name: string | null;
  readonly type: OrganisationGroupType;
  readonly organisationId: string;
  readonly organisationRole: OrganisationMemberRole;
  readonly members: ListOf<OrganisationGroupMemberNode>;
  readonly teams: ListOf<{
    readonly id: string;
    readonly teamId: number;
    readonly name: string;
    readonly teamRole: TeamMemberRole;
  }>;
};

export type TOrganisationGroup = ReturnType<typeof toOrganisationGroup>;

/**
 * A group as the group pages and dialogs use it: members as an array, and each team with the team's id as `id` and
 * the team group's as `teamGroupId`.
 */
export const toOrganisationGroup = (group: OrganisationGroupNode) => ({
  id: group.id,
  name: group.name,
  type: group.type,
  organisationId: group.organisationId,
  organisationRole: group.organisationRole,
  members: group.members.items.map(({ node }) => node),
  teams: group.teams.items.map(({ node }) => ({
    id: node.teamId,
    teamGroupId: node.id,
    name: node.name,
    teamRole: node.teamRole,
  })),
});
