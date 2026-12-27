import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import type { EstateGlobalSettings } from "@graffiti/shared/records/rows.ts";
import { view } from "react-fate";

import type {
  RecipientSuggestions,
  Team,
  TeamEmail,
  TeamInvitations,
  TeamMember,
  TeamMemberInvitesPage,
  TeamMembersPage,
} from "../../server/fate/server";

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

export type TTeamSettings = Omit<EstateGlobalSettings, "id">;

/**
 * The team's own settings, from the JSON text `Team.teamSettings` carries.
 */
export const readTeamSettings = (teamSettings: string): TTeamSettings => {
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- the server writes this text from the settings row.
  const settings: TTeamSettings = JSON.parse(teamSettings);

  return settings;
};

/**
 * The viewer's team with its own settings, for the team settings pages.
 */
export const teamSettingsRequest = () =>
  ({
    team: {
      view: TeamSettingsView,
    },
  }) as const;

export const TeamMemberView = view<TeamMember>()({
  id: true,
  estateId: true,
  userId: true,
  role: true,
  isAdmin: true,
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
 * Every member of the viewer's team, for pickers.
 */
export const teamWithMembersRequest = () =>
  ({
    team: {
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
  estateId: number;
  query?: string;
  page?: number;
  perPage?: number;
};

/**
 * A page of the team's members, or null when the viewer is not in the team.
 */
export const teamMembersRequest = ({
  estateId,
  query,
  page,
  perPage,
}: TTeamMembersRequestFilters) =>
  ({
    estateMembers: {
      args: {
        estateId,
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
        resentAt: true,
        role: true,
        isAdmin: true,
        status: true,
      },
    },
  },
});

export type TTeamMemberInvitesRequestFilters = {
  estateId: number;
  query?: string;
  page?: number;
  perPage?: number;
  status?: EstateMemberInviteStatus;
};

/**
 * A page of the team's invites, or null for a viewer who cannot manage the team.
 */
export const teamMemberInvitesRequest = (filters: TTeamMemberInvitesRequestFilters) =>
  ({
    estateMemberInvites: {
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
          avatarImageId: true,
        },
      },
    },
  },
});

/**
 * The team invites sent to the viewer's email.
 */
export const teamInvitationsRequest = (status: EstateMemberInviteStatus) =>
  ({
    teamInvitations: {
      args: {
        status,
      },
      view: TeamInvitationsView,
    },
  }) as const;

export const TeamEmailView = view<TeamEmail>()({
  id: true,
  email: true,
  name: true,
  teamName: true,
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

/** The person's own settings: the invitations waiting for them, and the team email if it is their address. */
export const ownSettingsPageRequests = definePageRequests(() => ({
  invitations: teamInvitationsRequest(EstateMemberInviteStatus.PENDING),
  teamEmail: viewerTeamEmailRequest(),
}));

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
export const recipientSuggestionsRequest = (estateId: number, query: string) =>
  ({
    recipientSuggestions: {
      args: {
        estateId,
        query,
      },
      view: RecipientSuggestionsView,
    },
  }) as const;
