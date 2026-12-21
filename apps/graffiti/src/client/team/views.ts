import { OrganisationGroupType, OrganisationMemberRole } from '@graffiti/db/enums';
import type { TeamGlobalSettings } from '@graffiti/db/types';
import { view } from 'react-fate';

import type {
  External2faEndpoint,
  External2faEndpointTest,
  RecipientSuggestions,
  Team,
  TeamEmail,
  TeamGroup,
  TeamGroupMember,
  TeamGroupsPage,
  TeamMember,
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

export const TeamGroupIdView = view<TeamGroup>()({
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
  memberId: true,
  userId: true,
  teamRole: true,
  organisationRole: true,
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

const TeamGroupMemberView = view<TeamGroupMember>()({
  id: true,
  userId: true,
  name: true,
  email: true,
  avatarImageId: true,
});

const TeamGroupMemberListView = {
  items: {
    node: TeamGroupMemberView,
  },
} as const;

export const TeamGroupView = view<TeamGroup>()({
  id: true,
  teamId: true,
  teamRole: true,
  name: true,
  organisationGroupId: true,
  organisationGroupType: true,
  members: TeamGroupMemberListView,
});

export const TeamGroupListView = {
  items: {
    node: TeamGroupView,
  },
} as const;

export const TeamGroupsPageView = view<TeamGroupsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  groups: TeamGroupListView,
});

export type TTeamGroupsRequestFilters = {
  teamId: number;
  teamGroupId?: string;
  organisationRoles?: Array<OrganisationMemberRole>;
  types?: Array<OrganisationGroupType>;
  query?: string;
  page?: number;
  perPage?: number;
};

/**
 * A page of the team's groups. Empty for a viewer who cannot see the team.
 */
export const teamGroupsRequest = ({
  teamId,
  teamGroupId,
  organisationRoles,
  types,
  query,
  page,
  perPage,
}: TTeamGroupsRequestFilters) =>
  ({
    teamGroups: {
      args: {
        teamId,
        teamGroupId,
        organisationRoles,
        types,
        query,
        page,
        perPage,
      },
      view: TeamGroupsPageView,
    },
  }) as const;

export const TeamSummaryView = view<TeamSummary>()({
  id: true,
  name: true,
  url: true,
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
  organisationId: string;
  query?: string;
  page?: number;
  perPage?: number;
};

/**
 * A page of the organisation's teams that the viewer can see.
 */
export const teamsRequest = ({ organisationId, query, page, perPage }: TTeamsRequestFilters) =>
  ({
    teams: {
      args: {
        organisationId,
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

/**
 * The team's own groups, as the groups settings table pages and searches them.
 */
export const customTeamGroupsRequest = (teamId: number, { query, page, perPage }: TCustomTeamGroupsSearch) =>
  teamGroupsRequest({
    teamId,
    query,
    page,
    perPage,
    types: [OrganisationGroupType.CUSTOM],
  });

/**
 * The organisation group that gives every organisation member access to the team, when inheriting is on.
 */
export const teamInheritGroupRequest = (teamId: number) =>
  teamGroupsRequest({
    teamId,
    types: [OrganisationGroupType.INTERNAL_ORGANISATION],
    organisationRoles: [OrganisationMemberRole.MEMBER],
    perPage: 1,
  });

type TCustomTeamGroupsSearch = {
  query?: string;
  page?: number;
  perPage?: number;
};
