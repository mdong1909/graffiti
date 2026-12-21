import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { ADMIN_ROLE } from '@graffiti/lib/utils/is-admin';
import { view } from 'react-fate';

import type {
  AdminResult,
  AdminUser,
  AdminUserRow,
  AdminUsersPage,
  AdminUserTeam,
  AdminUserTeamsPage,
} from '../../server/fate/server';
import { urlInteger, urlLiteral, urlString } from '../use-url-filters';
import type { UrlFilterValues } from '../use-url-filters';

export const AdminUserView = view<AdminUser>()({
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  role: true,
  banned: true,
  twoFactorEnabled: true,
  signature: true,
});

/**
 * What the user page and its dialogs read of `AdminUserView`.
 */
export type TAdminUser = {
  id: number;
  name: string;
  email: string;
  role: string | null;
  banned: boolean | null;
  twoFactorEnabled: boolean | null;
};

export const AdminResultView = view<AdminResult>()({
  id: true,
});

/**
 * One user, or null when there is none with that id.
 */
export const adminUserRequest = (id: number) =>
  ({
    adminUser: {
      args: {
        id,
      },
      view: AdminUserView,
    },
  }) as const;

export const AdminUserRowView = view<AdminUserRow>()({
  id: true,
  name: true,
  email: true,
  role: true,
  documentCount: true,
});

export const AdminUserRowListView = {
  items: {
    node: AdminUserRowView,
  },
} as const;

export const AdminUsersPageView = view<AdminUsersPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  users: AdminUserRowListView,
});

export type TAdminUsersFilters = {
  query?: string;
  role?: string;
  page?: number;
  perPage?: number;
};

/**
 * A page of the admin users table.
 */
export const adminUsersRequest = ({ query, role, page, perPage }: TAdminUsersFilters) =>
  ({
    adminUsers: {
      args: {
        query,
        role,
        page,
        perPage,
      },
      view: AdminUsersPageView,
    },
  }) as const;

export const AdminUserTeamView = view<AdminUserTeam>()({
  id: true,
  teamId: true,
  name: true,
  url: true,
  createdAt: true,
  teamRole: true,
  organisationId: true,
  organisationName: true,
});

export const AdminUserTeamListView = {
  items: {
    node: AdminUserTeamView,
  },
} as const;

export const AdminUserTeamsPageView = view<AdminUserTeamsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  teams: AdminUserTeamListView,
});

/**
 * A page of the teams a user belongs to.
 */
export const adminUserTeamsRequest = ({
  userId,
  query,
  page,
  perPage,
}: {
  userId: number;
  query?: string;
  page?: number;
  perPage?: number;
}) =>
  ({
    adminUserTeams: {
      args: {
        userId,
        query,
        page,
        perPage,
      },
      view: AdminUserTeamsPageView,
    },
  }) as const;

/**
 * The admin users table's filters as the URL holds them.
 */
export const ADMIN_USERS_URL_FILTERS = {
  query: urlString,
  role: urlLiteral<typeof ADMIN_ROLE>([ADMIN_ROLE]),
  page: urlInteger,
  perPage: urlInteger,
};

/**
 * The users table's request filters from its URL filters. Hand-edited values such as `?page=0` or
 * `?perPage=500` fall back to the defaults, so the loader and the table ask for the same page.
 */
export const toAdminUsersFilters = ({
  query,
  role,
  page,
  perPage,
}: UrlFilterValues<typeof ADMIN_USERS_URL_FILTERS>): TAdminUsersFilters => {
  const pagination = ZUrlSearchParamsSchema.parse({
    page: page ?? undefined,
    perPage: perPage ?? undefined,
  });

  return {
    query: query || undefined,
    role: role ?? undefined,
    page: pagination.page,
    perPage: pagination.perPage,
  };
};
