import { desc, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminTags } from '@graffiti/db/schema';

import { adminProcedure } from '../../trpc';
import { ZGetAdminTagsRequestSchema, ZGetAdminTagsResponseSchema } from './get-admin-tags.types';

export const getAdminTagsRoute = adminProcedure
  .input(ZGetAdminTagsRequestSchema)
  .output(ZGetAdminTagsResponseSchema)
  .query(async ({ input }) => {
    return await db.query.adminTags.findMany({
      where:
        input.type === 'user' ? eq(adminTags.userId, input.userId) : eq(adminTags.organisationId, input.organisationId),
      with: {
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
  });
