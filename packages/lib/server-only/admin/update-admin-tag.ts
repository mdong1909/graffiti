import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminTags } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { TUpdateAdminTagInput } from '../../types/admin/tags';

export const updateAdminTag = async ({ tagId, data }: TUpdateAdminTagInput) => {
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
};
