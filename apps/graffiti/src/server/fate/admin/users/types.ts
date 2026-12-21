import type { TeamMemberRole } from '@graffiti/db/enums';
import { findUserTeams } from '@graffiti/lib/server-only/admin/find-user-teams';
import { findUsers } from '@graffiti/lib/server-only/admin/find-users';
import { getUserById } from '@graffiti/lib/server-only/user/get-user-by-id';
import { ADMIN_ROLE } from '@graffiti/lib/utils/is-admin';
import { dataView, list } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';
import { z } from 'zod';

import { nullWhenNotFound } from '../../errors';
import { adminType } from '../guard';
import { createPageId } from '../page-id';

export type AdminUserRecord = {
  id: number;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string | null;
  banned: boolean | null;
  twoFactorEnabled: boolean | null;
  signature: string | null;
};

export const adminUserDataView = dataView<AdminUserRecord>('AdminUser')({
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  role: true,
  banned: true,
  twoFactorEnabled: true,
  signature: true,
});

export type AdminUser = Entity<typeof adminUserDataView, 'AdminUser'>;

/**
 * A user as the admin users table lists them, with how many documents they own.
 */
export type AdminUserRowRecord = {
  id: number;
  name: string;
  email: string;
  role: string | null;
  documentCount: number;
};

export const adminUserRowDataView = dataView<AdminUserRowRecord>('AdminUserRow')({
  id: true,
  name: true,
  email: true,
  role: true,
  documentCount: true,
});

export type AdminUserRow = Entity<typeof adminUserRowDataView, 'AdminUserRow'>;

export type AdminUsersPageRecord = {
  id: string;
  users: Array<AdminUserRowRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const adminUsersPageDataView = dataView<AdminUsersPageRecord>('AdminUsersPage')({
  id: true,
  users: list(adminUserRowDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminUsersPage = Entity<typeof adminUsersPageDataView, 'AdminUsersPage', { users: Array<AdminUserRow> }>;

/**
 * A team a user belongs to, with their highest role in it. The id is `<userId>:<teamId>`, since the role is the
 * user's.
 */
export type AdminUserTeamRecord = {
  id: string;
  teamId: number;
  name: string;
  url: string;
  /**
   * ISO time.
   */
  createdAt: string;
  teamRole: TeamMemberRole;
  organisationId: string;
  organisationName: string;
};

export const adminUserTeamDataView = dataView<AdminUserTeamRecord>('AdminUserTeam')({
  id: true,
  teamId: true,
  name: true,
  url: true,
  createdAt: true,
  teamRole: true,
  organisationId: true,
  organisationName: true,
});

export type AdminUserTeam = Entity<typeof adminUserTeamDataView, 'AdminUserTeam'>;

export type AdminUserTeamsPageRecord = {
  id: string;
  teams: Array<AdminUserTeamRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const adminUserTeamsPageDataView = dataView<AdminUserTeamsPageRecord>('AdminUserTeamsPage')({
  id: true,
  teams: list(adminUserTeamDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminUserTeamsPage = Entity<
  typeof adminUserTeamsPageDataView,
  'AdminUserTeamsPage',
  { teams: Array<AdminUserTeam> }
>;

const usersPageId = createPageId(
  z.object({
    query: z.string().max(200).optional().catch(undefined),
    role: z.literal(ADMIN_ROLE).optional().catch(undefined),
    page: z.number().int().min(1).catch(1),
    perPage: z.number().int().min(1).max(100).catch(10),
  }),
);

const userTeamsPageId = createPageId(
  z.object({
    userId: z.number().int().min(1),
    query: z.string().max(200).optional().catch(undefined),
    page: z.number().int().min(1).catch(1),
    perPage: z.number().int().min(1).max(100).catch(10),
  }),
);

export const adminUserType = adminType<AdminUserRecord>({
  view: adminUserDataView,
  byIds: async ({ ids }) => {
    const users = await Promise.all(
      ids.map(async (id) => await getUserById({ id: Number(id) }).catch(nullWhenNotFound)),
    );

    return users.filter((user) => user !== null);
  },
  root: {
    name: 'adminUser',
    id: (_ctx, args) => (Number.isInteger(args?.id) && Number(args?.id) > 0 ? String(args?.id) : null),
  },
});

export const adminUserRowType = adminType<AdminUserRowRecord>({
  view: adminUserRowDataView,
  byIds: async () => [],
});

export const adminUsersPageType = adminType<AdminUsersPageRecord>({
  view: adminUsersPageDataView,
  byIds: async ({ ids }) => {
    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = usersPageId.parse(id);

        if (!filters) {
          return null;
        }

        const result = await findUsers(filters);

        return {
          id,
          users: result.data,
          count: result.count,
          currentPage: result.currentPage,
          perPage: result.perPage,
          totalPages: result.totalPages,
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'adminUsers',
    id: (_ctx, args) => usersPageId.fromArgs(args),
  },
});

export const adminUserTeamType = adminType<AdminUserTeamRecord>({
  view: adminUserTeamDataView,
  byIds: async () => [],
});

export const adminUserTeamsPageType = adminType<AdminUserTeamsPageRecord>({
  view: adminUserTeamsPageDataView,
  byIds: async ({ ids }) => {
    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = userTeamsPageId.parse(id);

        if (!filters) {
          return null;
        }

        const result = await findUserTeams(filters);

        return {
          id,
          teams: result.data.map((team): AdminUserTeamRecord => ({
            id: `${filters.userId}:${team.id}`,
            teamId: team.id,
            name: team.name,
            url: team.url,
            createdAt: team.createdAt.toISOString(),
            teamRole: team.teamRole,
            organisationId: team.organisation.id,
            organisationName: team.organisation.name,
          })),
          count: result.count,
          currentPage: result.currentPage,
          perPage: result.perPage,
          totalPages: result.totalPages,
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: 'adminUserTeams',
    id: (_ctx, args) => userTeamsPageId.fromArgs(args),
  },
});

export default [adminUserType, adminUserRowType, adminUsersPageType, adminUserTeamType, adminUserTeamsPageType];
