import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../../../db/client";
import { users } from "../../../../../db/schema/index";
import { findPendingSignatures } from "../../../../tools/esignature/signing/find-left-signers.server";
import { findUsers } from "../../../admin/find-users";
import { getActiveMembership } from "../../../team/get-active-team";
import { getUserById } from "../../../user/get-user-by-id";
import { fateType } from "../../define";
import { nullWhenNotFound } from "../../errors";
import { createPageId } from "../page-id";

export type AdminUserRecord = {
  id: number;
  name: string;
  email: string;
  emailVerified: boolean;
  /**
   * Null once the membership has ended.
   */
  role: EstateMemberRole | null;
  isAdmin: boolean;
  banned: boolean | null;
  twoFactorEnabled: boolean | null;
  signature: string | null;
  /**
   * JSON text: the signatures open documents still need from them.
   */
  pendingSignatures: string;
};

export const adminUserDataView = dataView<AdminUserRecord>("AdminUser")({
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

export type AdminUser = Entity<typeof adminUserDataView, "AdminUser">;

/**
 * A user as the Members section lists them, with how many documents they own.
 */
export type AdminUserRowRecord = {
  id: number;
  name: string;
  email: string;
  role: EstateMemberRole | null;
  isAdmin: boolean;
  documentCount: number;
  /**
   * ISO time.
   */
  createdAt: string;
  /**
   * ISO time, or null for someone who never has.
   */
  lastSignedIn: string | null;
  whatsappNumber: string | null;
};

export const adminUserRowDataView = dataView<AdminUserRowRecord>("AdminUserRow")({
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

export type AdminUserRow = Entity<typeof adminUserRowDataView, "AdminUserRow">;

export type AdminUsersPageRecord = {
  id: string;
  users: Array<AdminUserRowRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const adminUsersPageDataView = dataView<AdminUsersPageRecord>("AdminUsersPage")({
  id: true,
  users: list(adminUserRowDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminUsersPage = Entity<
  typeof adminUsersPageDataView,
  "AdminUsersPage",
  { users: Array<AdminUserRow> }
>;

const usersPageId = createPageId(
  z.object({
    query: z.string().max(200).optional().catch(undefined),
    role: z.enum(EstateMemberRole).optional().catch(undefined),
    isAdmin: z.boolean().optional().catch(undefined),
    page: z.number().int().min(1).catch(1),
    perPage: z.number().int().min(1).max(100).catch(10),
  }),
);

export const adminUserType = fateType<AdminUserRecord>({
  view: adminUserDataView,
  byIds: async ({ ids }) => {
    const userRecords = await Promise.all(
      ids.map(async (id) => await loadAdminUserRecord(Number(id)).catch(nullWhenNotFound)),
    );

    return userRecords.filter((user) => user !== null);
  },
  root: {
    name: "adminUser",
    id: (_ctx, args) =>
      Number.isInteger(args?.id) && Number(args?.id) > 0 ? String(args?.id) : null,
  },
});

export const adminUserRowType = fateType<AdminUserRowRecord>({
  view: adminUserRowDataView,
  byIds: async () => [],
});

export const adminUsersPageType = fateType<AdminUsersPageRecord>({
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
          users: result.data.map((user): AdminUserRowRecord => ({
            ...user,
            createdAt: user.createdAt.toISOString(),
            lastSignedIn: user.lastSignedIn?.toISOString() ?? null,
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
    name: "adminUsers",
    id: (_ctx, args) => usersPageId.fromArgs(args),
  },
});

export const loadAdminUserRecord = async (id: number): Promise<AdminUserRecord> => {
  const [user, membership, pendingSignatures] = await Promise.all([
    getUserById({ id }),
    getActiveMembership(id),
    findPendingSignatures(db, eq(users.id, id)),
  ]);

  return {
    ...user,
    role: membership?.role ?? null,
    isAdmin: membership?.isAdmin ?? false,
    pendingSignatures: JSON.stringify(pendingSignatures),
  };
};

export default [adminUserType, adminUserRowType, adminUsersPageType];
