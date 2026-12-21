import type { TAdminTagSubject } from '@graffiti/lib/types/admin/tags';
import { view } from 'react-fate';

import type { AdminResult, AdminSubjectTags, AdminTag, AdminTagsPage } from '../../server/fate/server';

export const AdminResultView = view<AdminResult>()({
  id: true,
});

export const AdminTagView = view<AdminTag>()({
  id: true,
  type: true,
  description: true,
  userId: true,
  userEmail: true,
  organisationId: true,
  organisationName: true,
  createdByUserEmail: true,
  createdAt: true,
  updatedAt: true,
});

export const AdminTagListView = {
  items: {
    node: AdminTagView,
  },
} as const;

export const AdminSubjectTagsView = view<AdminSubjectTags>()({
  id: true,
  tags: AdminTagListView,
});

/**
 * Every tag on one user or one organisation, newest first.
 */
export const adminSubjectTagsRequest = (subject: TAdminTagSubject) =>
  ({
    adminSubjectTags: {
      args: subject,
      view: AdminSubjectTagsView,
    },
  }) as const;

export const AdminTagsPageView = view<AdminTagsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  tags: AdminTagListView,
});

export type TAdminTagsFilters = {
  query?: string;
  type?: string;
  subjectType?: string;
  orderByColumn?: string;
  orderByDirection?: string;
  page?: number;
  perPage?: number;
};

/**
 * A page of the tags table.
 */
export const adminTagsRequest = ({
  query,
  type,
  subjectType,
  orderByColumn,
  orderByDirection,
  page,
  perPage,
}: TAdminTagsFilters) =>
  ({
    adminTags: {
      args: {
        query,
        type,
        subjectType,
        orderByColumn,
        orderByDirection,
        page,
        perPage,
      },
      view: AdminTagsPageView,
    },
  }) as const;
