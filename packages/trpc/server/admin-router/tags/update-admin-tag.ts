import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminTags } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';

import { adminProcedure } from '../../trpc';
import { ZUpdateAdminTagRequestSchema, ZUpdateAdminTagResponseSchema } from './update-admin-tag.types';

export const updateAdminTagRoute = adminProcedure
  .input(ZUpdateAdminTagRequestSchema)
  .output(ZUpdateAdminTagResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { tagId, data } = input;

    ctx.logger.info({
      input: {
        tagId,
        type: data.type,
      },
    });

    const [tag] = await db
      .update(adminTags)
      .set({
        type: data.type,
        description: data.description,
      })
      .where(eq(adminTags.id, tagId))
      .returning();

    if (!tag) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Tag not found' });
    }

    return tag;
  });
