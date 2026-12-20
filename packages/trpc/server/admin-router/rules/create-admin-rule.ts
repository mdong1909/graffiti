import { desc } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminRules } from '@graffiti/db/schema';
import { generateDatabaseId } from '@graffiti/lib/universal/id';
import { validateAdminRuleDefinition, validateAdminRuleExemptions } from '@graffiti/lib/utils/admin-rules';

import { adminProcedure } from '../../trpc';
import { ZCreateAdminRuleRequestSchema, ZCreateAdminRuleResponseSchema } from './create-admin-rule.types';

export const createAdminRuleRoute = adminProcedure
  .input(ZCreateAdminRuleRequestSchema)
  .output(ZCreateAdminRuleResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { name, description, trigger, mode, stopOnMatch, definition, exemptOrganisationIds } = input;

    ctx.logger.info({
      input: {
        name,
        trigger,
        mode,
      },
    });

    validateAdminRuleDefinition(trigger, definition);
    validateAdminRuleExemptions(trigger, exemptOrganisationIds);

    const lastRule = await db.query.adminRules.findFirst({
      orderBy: desc(adminRules.priority),
      columns: {
        priority: true,
      },
    });

    const [rule] = await db
      .insert(adminRules)
      .values({
        id: generateDatabaseId('admin_rule'),
        name,
        description,
        trigger,
        mode,
        stopOnMatch,
        definition,
        exemptOrganisationIds,
        priority: (lastRule?.priority ?? -1) + 1,
      })
      .returning();

    return rule;
  });
