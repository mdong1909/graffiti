import type { SQL } from 'drizzle-orm';
import { desc, eq, inArray } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminTags } from '@graffiti/db/schema';

import type { TAdminTagSubject } from '../../types/admin/tags';

/**
 * Every tag on the user or organisation, newest first.
 */
export const getAdminTags = async (subject: TAdminTagSubject) =>
  await findAdminTagsWhere(
    subject.type === 'user'
      ? eq(adminTags.userId, subject.userId)
      : eq(adminTags.organisationId, subject.organisationId),
  );

export const getAdminTagsByIds = async (ids: Array<string>) => await findAdminTagsWhere(inArray(adminTags.id, ids));

export type AdminTagListItem = Awaited<ReturnType<typeof findAdminTagsWhere>>[number];

const findAdminTagsWhere = async (where: SQL) =>
  await db.query.adminTags.findMany({
    where,
    with: {
      user: {
        columns: {
          id: true,
          name: true,
          email: true,
        },
      },
      organisation: {
        columns: {
          id: true,
          name: true,
          url: true,
        },
      },
      createdByUser: {
        columns: {
          id: true,
          name: true,
          email: true,
        },
      },
      adminRule: {
        columns: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: desc(adminTags.createdAt),
  });
