import type { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { view } from "react-fate";

import type { AdminUser, AdminUserRow, AdminUsersPage } from "../../server/fate/server";

export const AdminUserView = view<AdminUser>()({
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  role: true,
  isAdmin: true,
  banned: true,
  twoFactorEnabled: true,
  signature: true,
  pendingSignatures: true,
});

/**
 * What a person's row and its dialogs read of `AdminUserView`.
 */
export type TAdminUser = {
  id: number;
  name: string;
  email: string;
  role: EstateMemberRole | null;
  isAdmin: boolean;
  banned: boolean | null;
  twoFactorEnabled: boolean | null;
  /**
   * JSON text: the signatures open documents still need from them.
   */
  pendingSignatures: string;
};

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
  isAdmin: true,
  documentCount: true,
  createdAt: true,
  lastSignedIn: true,
  whatsappNumber: true,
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

export type TPeopleFilters = {
  query?: string;
  role?: EstateMemberRole;
  isAdmin?: boolean;
  page?: number;
  perPage?: number;
};

/**
 * A page of everyone with an account, for the Members section.
 */
export const adminUsersRequest = ({ query, role, isAdmin, page, perPage }: TPeopleFilters) =>
  ({
    adminUsers: {
      args: {
        query,
        role,
        isAdmin,
        page,
        perPage,
      },
      view: AdminUsersPageView,
    },
  }) as const;

/** What the Members section opens on. The page's loader asks for the same, or a full page load has nothing to draw. */
export const INITIAL_PEOPLE_FILTERS: TPeopleFilters = {
  page: 1,
  perPage: 10,
};
