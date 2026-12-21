import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminTags } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';

export const deleteAdminTag = async ({ tagId }: { tagId: string }) => {
  const deleted = await db.delete(adminTags).where(eq(adminTags.id, tagId)).returning({ id: adminTags.id });

  if (deleted.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Tag not found' });
  }
};
