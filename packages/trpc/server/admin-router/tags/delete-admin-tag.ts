import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminTags } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';

import { adminProcedure } from '../../trpc';
import { ZDeleteAdminTagRequestSchema, ZDeleteAdminTagResponseSchema } from './delete-admin-tag.types';

export const deleteAdminTagRoute = adminProcedure
  .input(ZDeleteAdminTagRequestSchema)
  .output(ZDeleteAdminTagResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { tagId } = input;

    ctx.logger.info({
      input: {
        tagId,
      },
    });

    const deleted = await db.delete(adminTags).where(eq(adminTags.id, tagId)).returning({ id: adminTags.id });

    if (deleted.length === 0) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Tag not found' });
    }
  });
