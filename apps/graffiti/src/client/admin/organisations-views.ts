import type {
  OrganisationClaim,
  OrganisationGlobalSettings,
  OrganisationMonthlyStat,
  TeamGlobalSettings,
} from '@graffiti/db/types';
import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import type { TClaimFlags, TRateLimitArray } from '@graffiti/lib/types/subscription';
import { currentMonthlyPeriod } from '@graffiti/lib/universal/monthly-period';
import { view } from 'react-fate';

import type {
  AdminOrganisation,
  AdminOrganisationMember,
  AdminOrganisationRow,
  AdminOrganisationsPage,
  AdminOrganisationTeam,
  AdminOrganisationUpdate,
  AdminResult,
  AdminTeam,
  AdminTeamInvite,
  AdminTeamMember,
  OrganisationStat,
  OrganisationStatsPage,
  SubscriptionClaim,
  SubscriptionClaimsPage,
} from '../../server/fate/server';

export const AdminResultView = view<AdminResult>()({
  id: true,
});

export const AdminOrganisationRowView = view<AdminOrganisationRow>()({
  id: true,
  name: true,
  url: true,
  createdAt: true,
  ownerId: true,
  ownerName: true,
  ownerEmail: true,
});

export const AdminOrganisationRowListView = {
  items: {
    node: AdminOrganisationRowView,
  },
} as const;

export const AdminOrganisationsPageView = view<AdminOrganisationsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  organisations: AdminOrganisationRowListView,
});

export type TAdminOrganisationsFilters = {
  query?: string;
  page?: number;
  perPage?: number;
  ownerUserId?: number;
  memberUserId?: number;
};

/**
 * A page of every organisation, for admins, filtered as the URL and the caller say.
 */
export const adminOrganisationsRequest = ({
  query,
  page,
  perPage,
  ownerUserId,
  memberUserId,
}: TAdminOrganisationsFilters) =>
  ({
    adminOrganisations: {
      args: {
        query,
        page,
        perPage,
        ownerUserId,
        memberUserId,
      },
      view: AdminOrganisationsPageView,
    },
  }) as const;

export const AdminOrganisationMemberView = view<AdminOrganisationMember>()({
  id: true,
  userId: true,
  createdAt: true,
  userName: true,
  userEmail: true,
  organisationRole: true,
});

export const AdminOrganisationMemberListView = {
  items: {
    node: AdminOrganisationMemberView,
  },
} as const;

export const AdminOrganisationTeamView = view<AdminOrganisationTeam>()({
  id: true,
  name: true,
  url: true,
  createdAt: true,
});

export const AdminOrganisationTeamListView = {
  items: {
    node: AdminOrganisationTeamView,
  },
} as const;

export const AdminOrganisationView = view<AdminOrganisation>()({
  id: true,
  name: true,
  url: true,
  ownerUserId: true,
  createdAt: true,
  organisationClaim: true,
  organisationGlobalSettings: true,
  monthlyStats: true,
  members: AdminOrganisationMemberListView,
  teams: AdminOrganisationTeamListView,
});

export const AdminOrganisationUpdateView = view<AdminOrganisationUpdate>()({
  id: true,
  isNotificationSent: true,
  organisation: AdminOrganisationView,
});

/**
 * One organisation, or null when there is none with that id.
 */
export const adminOrganisationRequest = (id: string) =>
  ({
    adminOrganisation: {
      args: {
        id,
      },
      view: AdminOrganisationView,
    },
  }) as const;

export const AdminTeamMemberView = view<AdminTeamMember>()({
  id: true,
  memberId: true,
  userId: true,
  createdAt: true,
  userName: true,
  userEmail: true,
  teamRole: true,
  organisationRole: true,
});

export const AdminTeamMemberListView = {
  items: {
    node: AdminTeamMemberView,
  },
} as const;

export const AdminTeamInviteView = view<AdminTeamInvite>()({
  id: true,
  email: true,
  createdAt: true,
  organisationRole: true,
  status: true,
});

export const AdminTeamInviteListView = {
  items: {
    node: AdminTeamInviteView,
  },
} as const;

export const AdminTeamView = view<AdminTeam>()({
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
  teamMembers: AdminTeamMemberListView,
  pendingInvites: AdminTeamInviteListView,
});

/**
 * One team, or null when there is none with that id.
 */
export const adminTeamRequest = (id: number) =>
  ({
    adminTeam: {
      args: {
        id,
      },
      view: AdminTeamView,
    },
  }) as const;

export const OrganisationStatView = view<OrganisationStat>()({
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

export const OrganisationStatListView = {
  items: {
    node: OrganisationStatView,
  },
} as const;

export const OrganisationStatsPageView = view<OrganisationStatsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  stats: OrganisationStatListView,
});

export type TOrganisationStatsOrderByColumn =
  | 'documentCount'
  | 'emailCount'
  | 'apiCount'
  | 'emailReports'
  | 'teamCount'
  | 'totalCount';

export type TOrganisationStatsFilters = {
  query?: string;
  page?: number;
  perPage?: number;
  period: string;
  claimId?: string;
  orderByColumn?: TOrganisationStatsOrderByColumn;
  orderByDirection: 'asc' | 'desc';
};

/**
 * The organisation stats table's filters from the URL: the current month unless one is picked.
 */
export const parseOrganisationStatsSearchParams = (searchParams: URLSearchParams): TOrganisationStatsFilters => {
  const { query, page, perPage } = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams));

  return {
    query,
    page,
    perPage,
    period: searchParams.get('period') ?? currentMonthlyPeriod(),
    claimId: searchParams.get('claimId') || undefined,
    orderByColumn: parseOrderByColumn(searchParams.get('orderByColumn')),
    orderByDirection: searchParams.get('orderByDirection') === 'asc' ? 'asc' : 'desc',
  };
};

export const organisationStatsRequest = ({
  query,
  page,
  perPage,
  period,
  claimId,
  orderByColumn,
  orderByDirection,
}: TOrganisationStatsFilters) =>
  ({
    adminOrganisationStats: {
      args: {
        query,
        page,
        perPage,
        period,
        claimId,
        orderByColumn,
        orderByDirection,
      },
      view: OrganisationStatsPageView,
    },
  }) as const;

export const SubscriptionClaimView = view<SubscriptionClaim>()({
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

export const SubscriptionClaimListView = {
  items: {
    node: SubscriptionClaimView,
  },
} as const;

export const SubscriptionClaimsPageView = view<SubscriptionClaimsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  claims: SubscriptionClaimListView,
});

export type TSubscriptionClaimsFilters = {
  query?: string;
  page?: number;
  perPage?: number;
};

export const subscriptionClaimsRequest = ({ query, page, perPage }: TSubscriptionClaimsFilters) =>
  ({
    subscriptionClaims: {
      args: {
        query,
        page,
        perPage,
      },
      view: SubscriptionClaimsPageView,
    },
  }) as const;

/**
 * Every claim, for the stats page's claim filter.
 */
export const allSubscriptionClaimsRequest = () =>
  subscriptionClaimsRequest({
    perPage: 100,
  });

/**
 * A table's paging and search from the URL.
 */
export const parsePagingSearchParams = (searchParams: URLSearchParams) => {
  const { query, page, perPage } = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams));

  return {
    query,
    page,
    perPage,
  };
};

export type TAdminOrganisationClaim = Omit<OrganisationClaim, 'createdAt' | 'updatedAt'>;

export type TAdminMonthlyStat = Pick<
  OrganisationMonthlyStat,
  'period' | 'documentCount' | 'emailCount' | 'apiCount' | 'emailReports'
>;

/**
 * The JSON text fields of an organisation, as the objects they hold.
 */
export const parseAdminOrganisationJson = (organisation: {
  organisationClaim: string;
  organisationGlobalSettings: string;
  monthlyStats: string;
}) => ({
  organisationClaim: parseJson<TAdminOrganisationClaim>(organisation.organisationClaim),
  organisationGlobalSettings: parseJson<OrganisationGlobalSettings>(organisation.organisationGlobalSettings),
  monthlyStats: parseJson<Array<TAdminMonthlyStat>>(organisation.monthlyStats),
});

export const parseAdminTeamJson = (team: {
  organisationGlobalSettings: string;
  teamGlobalSettings: string | null;
}) => ({
  organisationGlobalSettings: parseJson<OrganisationGlobalSettings>(team.organisationGlobalSettings),
  teamGlobalSettings: team.teamGlobalSettings === null ? null : parseJson<TeamGlobalSettings>(team.teamGlobalSettings),
});

/**
 * A subscription claim's JSON text fields, as the objects they hold.
 */
export const parseSubscriptionClaimJson = <
  Claim extends {
    flags: string;
    documentRateLimits: string;
    emailRateLimits: string;
    apiRateLimits: string;
  },
>(
  claim: Claim,
) => ({
  ...claim,
  flags: parseJson<TClaimFlags>(claim.flags),
  documentRateLimits: parseJson<TRateLimitArray>(claim.documentRateLimits),
  emailRateLimits: parseJson<TRateLimitArray>(claim.emailRateLimits),
  apiRateLimits: parseJson<TRateLimitArray>(claim.apiRateLimits),
});

const parseJson = <T>(value: string): T =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the server wrote the field with `JSON.stringify` from a typed row of this shape.
  JSON.parse(value) as T;

const parseOrderByColumn = (value: string | null): TOrganisationStatsOrderByColumn | undefined => {
  if (
    value === 'documentCount' ||
    value === 'emailCount' ||
    value === 'apiCount' ||
    value === 'emailReports' ||
    value === 'teamCount' ||
    value === 'totalCount'
  ) {
    return value;
  }

  return undefined;
};
