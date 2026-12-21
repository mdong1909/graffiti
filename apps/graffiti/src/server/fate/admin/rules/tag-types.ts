import { findAdminTags } from '@graffiti/lib/server-only/admin/find-admin-tags';
import { getAdminTags, getAdminTagsByIds } from '@graffiti/lib/server-only/admin/get-admin-tags';
import type { AdminTagListItem } from '@graffiti/lib/server-only/admin/get-admin-tags';
import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';
import { dataView, list } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import { adminType } from '../guard';
import { adminSubjectTagsId, adminTagsPageId, parseAdminSubjectTagsId } from './page-ids';

/**
 * A tag on a user or an organisation, with who or what it is on and who or which rule added it. A related row
 * that has been deleted leaves its fields null.
 */
export type AdminTagRecord = {
  id: string;
  type: TAdminTagType;
  description: string;
  userId: number | null;
  userEmail: string | null;
  organisationId: string | null;
  organisationName: string | null;
  createdByUserEmail: string | null;
  adminRuleId: string | null;
  adminRuleName: string | null;
  /**
   * ISO times. Create writes both from one clock read, so any difference means an edit.
   */
  createdAt: string;
  updatedAt: string;
};

export const adminTagDataView = dataView<AdminTagRecord>('AdminTag')({
  id: true,
  type: true,
  description: true,
  userId: true,
  userEmail: true,
  organisationId: true,
  organisationName: true,
  createdByUserEmail: true,
  adminRuleId: true,
  adminRuleName: true,
  createdAt: true,
  updatedAt: true,
});

export type AdminTag = Entity<typeof adminTagDataView, 'AdminTag'>;

/**
 * Every tag on one user or one organisation, newest first.
 */
export type AdminSubjectTagsRecord = {
  id: string;
  tags: Array<AdminTagRecord>;
};

export const adminSubjectTagsDataView = dataView<AdminSubjectTagsRecord>('AdminSubjectTags')({
  id: true,
  tags: list(adminTagDataView),
});

export type AdminSubjectTags = Entity<typeof adminSubjectTagsDataView, 'AdminSubjectTags', { tags: Array<AdminTag> }>;

export type AdminTagsPageRecord = {
  id: string;
  tags: Array<AdminTagRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const adminTagsPageDataView = dataView<AdminTagsPageRecord>('AdminTagsPage')({
  id: true,
  tags: list(adminTagDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type AdminTagsPage = Entity<typeof adminTagsPageDataView, 'AdminTagsPage', { tags: Array<AdminTag> }>;

export const adminTagType = adminType<AdminTagRecord>({
  view: adminTagDataView,
  byIds: async ({ ids }) => (await getAdminTagsByIds(ids)).map(toAdminTagRecord),
});

export const adminSubjectTagsType = adminType<AdminSubjectTagsRecord>({
  view: adminSubjectTagsDataView,
  byIds: async ({ ids }) =>
    await Promise.all(
      ids.flatMap((id) => {
        const subject = parseAdminSubjectTagsId(id);

        return subject
          ? [
              getAdminTags(subject).then((tags) => ({
                id,
                tags: tags.map(toAdminTagRecord),
              })),
            ]
          : [];
      }),
    ),
  root: {
    name: 'adminSubjectTags',
    id: (_ctx, args) => adminSubjectTagsId(args),
  },
});

export const adminTagsPageType = adminType<AdminTagsPageRecord>({
  view: adminTagsPageDataView,
  byIds: async ({ ids }) => {
    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = adminTagsPageId.parse(id);

        if (!filters) {
          return null;
        }

        const result = await findAdminTags(filters);

        return {
          id,
          tags: result.data.map(toAdminTagRecord),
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
    name: 'adminTags',
    id: (_ctx, args) => adminTagsPageId.fromArgs(args),
  },
});

export const toAdminTagRecord = (tag: AdminTagListItem): AdminTagRecord => ({
  id: tag.id,
  type: tag.type,
  description: tag.description,
  userId: tag.userId,
  userEmail: tag.user?.email ?? null,
  organisationId: tag.organisationId,
  organisationName: tag.organisation?.name ?? null,
  createdByUserEmail: tag.createdByUser?.email ?? null,
  adminRuleId: tag.adminRuleId,
  adminRuleName: tag.adminRule?.name ?? null,
  createdAt: tag.createdAt.toISOString(),
  updatedAt: tag.updatedAt.toISOString(),
});

export default [adminTagType, adminSubjectTagsType, adminTagsPageType];
