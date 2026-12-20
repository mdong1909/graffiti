import { db } from '@graffiti/db';
import { adminTags } from '@graffiti/db/schema';
import { generateDatabaseId } from '@graffiti/lib/universal/id';

import { adminProcedure } from '../../trpc';
import { ZCreateAdminTagRequestSchema, ZCreateAdminTagResponseSchema } from './create-admin-tag.types';

export const createAdminTagRoute = adminProcedure
  .input(ZCreateAdminTagRequestSchema)
  .output(ZCreateAdminTagResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { userId, organisationId, type, description } = input;

    ctx.logger.info({
      input: {
        userId,
        organisationId,
        type,
      },
    });

    const [tag] = await db
      .insert(adminTags)
      .values({
        id: generateDatabaseId('admin_tag'),
        type,
        description,
        userId,
        organisationId,
        createdByUserId: ctx.user.id,
      })
      .returning();

    return tag;
  });
