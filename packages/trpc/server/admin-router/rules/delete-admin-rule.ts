import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminRules } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';

import { adminProcedure } from '../../trpc';
import { ZDeleteAdminRuleRequestSchema, ZDeleteAdminRuleResponseSchema } from './delete-admin-rule.types';

export const deleteAdminRuleRoute = adminProcedure
  .input(ZDeleteAdminRuleRequestSchema)
  .output(ZDeleteAdminRuleResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { ruleId } = input;

    ctx.logger.info({
      input: {
        ruleId,
      },
    });

    const deleted = await db.delete(adminRules).where(eq(adminRules.id, ruleId)).returning({ id: adminRules.id });

    if (deleted.length === 0) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Rule not found' });
    }
  });
