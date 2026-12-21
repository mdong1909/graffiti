import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminRules } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';

export const deleteAdminRule = async ({ ruleId }: { ruleId: string }) => {
  const deleted = await db.delete(adminRules).where(eq(adminRules.id, ruleId)).returning({ id: adminRules.id });

  if (deleted.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Rule not found' });
  }
};
