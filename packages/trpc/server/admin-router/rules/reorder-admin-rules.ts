import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminRules } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';

import { adminProcedure } from '../../trpc';
import { ZReorderAdminRulesRequestSchema, ZReorderAdminRulesResponseSchema } from './reorder-admin-rules.types';

export const reorderAdminRulesRoute = adminProcedure
  .input(ZReorderAdminRulesRequestSchema)
  .output(ZReorderAdminRulesResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { ruleIds } = input;

    ctx.logger.info({
      input: {
        ruleIds,
      },
    });

    const rules = await db.query.adminRules.findMany({
      columns: {
        id: true,
      },
    });

    const existingRuleIds = new Set(rules.map((rule) => rule.id));

    const isFullOrdering =
      ruleIds.length === existingRuleIds.size &&
      new Set(ruleIds).size === ruleIds.length &&
      ruleIds.every((ruleId) => existingRuleIds.has(ruleId));

    if (!isFullOrdering) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, { message: 'Every rule must be included exactly once' });
    }

    await db.transaction(async (tx) => {
      for (const [priority, ruleId] of ruleIds.entries()) {
        await tx.update(adminRules).set({ priority }).where(eq(adminRules.id, ruleId));
      }
    });
  });
