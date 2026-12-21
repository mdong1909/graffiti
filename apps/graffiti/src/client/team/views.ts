import type { TeamMemberInviteStatus } from '@graffiti/db/enums';
import type { TeamGlobalSettings } from '@graffiti/db/types';
import { view } from 'react-fate';

import type {
  External2faEndpoint,
  External2faEndpointTest,
  RecipientSuggestions,
  Team,
  TeamEmail,
  TeamInvitations,
  TeamMember,
  TeamMemberInvitesPage,
  TeamMembersPage,
  TeamsPage,
  TeamSummary,
  UpdatedTeamSettings,
} from '../../server/fate/server';

/**
 * A team by id alone, for the answer of a write that the page follows with a refetch.
 */
export const TeamIdView = view<Team>()({
  id: true,
});

export const TeamEmailIdView = view<TeamEmail>()({
  id: true,
});

export const TeamSettingsView = view<Team>()({
  id: true,
  teamSettings: true,
});

export type TTeamSettings = Omit<TeamGlobalSettings, 'id'>;

/**
 * The team's own settings, from the JSON text `Team.teamSettings` carries.
 */
export const readTeamSettings = (teamSettings: string): TTeamSettings => {
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- the server writes this text from the settings row.
  const settings: TTeamSettings = JSON.parse(teamSettings);

  return settings;
};

/**
 * The team with its own settings, for the team settings pages.
 */
export const teamSettingsRequest = (teamUrl: string) =>
  ({
    team: {
      args: {
        url: teamUrl,
      },
      view: TeamSettingsView,
    },
  }) as const;

export const UpdatedTeamSettingsView = view<UpdatedTeamSettings>()({
  id: true,
  cssWarnings: true,
  team: TeamSettingsView,
});

export const TeamMemberView = view<TeamMember>()({
  id: true,
  teamId: true,
  userId: true,
  teamRole: true,
  email: true,
  name: true,
  avatarImageId: true,
  createdAt: true,
});

export const TeamMemberListView = {
  items: {
    node: TeamMemberView,
  },
} as const;

export const TeamWithMembersView = view<Team>()({
  id: true,
  members: TeamMemberListView,
});

/**
 * Every member of the team, for pickers.
 */
export const teamWithMembersRequest = (teamUrl: string) =>
  ({
    team: {
      args: {
        url: teamUrl,
      },
      view: TeamWithMembersView,
    },
  }) as const;

export const TeamMembersPageView = view<TeamMembersPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  members: TeamMemberListView,
});

export type TTeamMembersRequestFilters = {
  teamId: number;
  query?: string;
  page?: number;
  perPage?: number;
};

/**
 * A page of the team's members, or null when the viewer is not in the team.
 */
export const teamMembersRequest = ({ teamId, query, page, perPage }: TTeamMembersRequestFilters) =>
  ({
    teamMembers: {
      args: {
        teamId,
        query,
        page,
        perPage,
      },
      view: TeamMembersPageView,
    },
  }) as const;

export const TeamMemberInvitesPageView = view<TeamMemberInvitesPage>()({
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
        role: true,
        status: true,
      },
    },
  },
});

export type TTeamMemberInvitesRequestFilters = {
  teamId: number;
  query?: string;
  page?: number;
  perPage?: number;
  status?: TeamMemberInviteStatus;
};

/**
 * A page of the team's invites, or null for a viewer who cannot manage the team.
 */
export const teamMemberInvitesRequest = (filters: TTeamMemberInvitesRequestFilters) =>
  ({
    teamMemberInvites: {
      args: filters,
      view: TeamMemberInvitesPageView,
    },
  }) as const;

export const TeamInvitationsView = view<TeamInvitations>()({
  id: true,
  invitations: {
    items: {
      node: {
        id: true,
        token: true,
        team: {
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
 * The team invites sent to the viewer's email.
 */
export const teamInvitationsRequest = (status: TeamMemberInviteStatus) =>
  ({
    teamInvitations: {
      args: {
        status,
      },
      view: TeamInvitationsView,
    },
  }) as const;

export const TeamAuthenticationPortalView = view<Team>()({
  id: true,
  authenticationPortal: {
    id: true,
    defaultTeamRole: true,
    enabled: true,
    clientId: true,
    wellKnownUrl: true,
    autoProvisionUsers: true,
    allowedDomains: true,
    allowPersonalTeams: true,
    clientSecretProvided: true,
  },
});

/**
 * The team's SSO portal: null for a viewer who cannot manage it or a claim without a portal.
 */
export const teamAuthenticationPortalRequest = (teamUrl: string) =>
  ({
    team: {
      args: {
        url: teamUrl,
      },
      view: TeamAuthenticationPortalView,
    },
  }) as const;

export const TeamQuotaFlagsView = view<Team>()({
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

export const teamQuotaFlagsRequest = (teamUrl: string) =>
  ({
    team: {
      args: {
        url: teamUrl,
      },
      view: TeamQuotaFlagsView,
    },
  }) as const;

export const TeamSummaryView = view<TeamSummary>()({
  id: true,
  name: true,
  url: true,
  type: true,
  ownerUserId: true,
  avatarImageId: true,
  createdAt: true,
  currentTeamRole: true,
});

export const TeamSummaryListView = {
  items: {
    node: TeamSummaryView,
  },
} as const;

export const TeamsPageView = view<TeamsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  teams: TeamSummaryListView,
});

export type TTeamsRequestFilters = {
  query?: string;
  page?: number;
  perPage?: number;
};

/**
 * A page of the teams the viewer belongs to.
 */
export const teamsRequest = ({ query, page, perPage }: TTeamsRequestFilters) =>
  ({
    teams: {
      args: {
        query,
        page,
        perPage,
      },
      view: TeamsPageView,
    },
  }) as const;

export const TeamEmailView = view<TeamEmail>()({
  id: true,
  email: true,
  name: true,
  teamName: true,
  teamUrl: true,
});

/**
 * The team email that is the viewer's own address, or null.
 */
export const viewerTeamEmailRequest = () =>
  ({
    viewerTeamEmail: {
      view: TeamEmailView,
    },
  }) as const;

export const External2faEndpointView = view<External2faEndpoint>()({
  id: true,
  webhookId: true,
  webhookUrl: true,
  createdAt: true,
});

/**
 * The team's external 2FA endpoint, or null when it has none or the viewer cannot manage the team.
 */
export const external2faEndpointRequest = (teamId: number) =>
  ({
    external2faEndpoint: {
      args: {
        teamId,
      },
      view: External2faEndpointView,
    },
  }) as const;

export const External2faEndpointTestView = view<External2faEndpointTest>()({
  id: true,
  success: true,
  responseCode: true,
});

export const RecipientSuggestionsView = view<RecipientSuggestions>()({
  id: true,
  results: true,
});

export type TRecipientSuggestion = {
  name: string | null;
  email: string;
};

/**
 * The suggestions from the JSON text `RecipientSuggestions.results` carries.
 */
export const readRecipientSuggestions = (results: string): Array<TRecipientSuggestion> => {
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- the server writes this text from the suggestion rows.
  const suggestions: Array<TRecipientSuggestion> = JSON.parse(results);

  return suggestions;
};

/**
 * Recent recipients and members of the team that match `query`.
 */
export const recipientSuggestionsRequest = (teamId: number, query: string) =>
  ({
    recipientSuggestions: {
      args: {
        teamId,
        query,
      },
      view: RecipientSuggestionsView,
    },
  }) as const;
