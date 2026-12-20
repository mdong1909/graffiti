import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminRules } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';

import { adminProcedure } from '../../trpc';
import { ZGetAdminRuleRequestSchema, ZGetAdminRuleResponseSchema } from './get-admin-rule.types';
import { getAdminRuleListItems } from './get-admin-rules';

export const getAdminRuleRoute = adminProcedure
  .input(ZGetAdminRuleRequestSchema)
  .output(ZGetAdminRuleResponseSchema)
  .query(async ({ input }) => {
    const { ruleId } = input;

    const rule = await db.query.adminRules.findFirst({
      where: eq(adminRules.id, ruleId),
    });

    if (!rule) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Rule not found' });
    }

    const [ruleListItem] = await getAdminRuleListItems([rule]);

    return ruleListItem;
  });
