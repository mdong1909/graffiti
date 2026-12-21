import { desc } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminRules } from '@graffiti/db/schema';

import type { TCreateAdminRuleInput } from '../../types/admin/rules';
import { generateDatabaseId } from '../../universal/id';
import { validateAdminRuleDefinition, validateAdminRuleExemptions } from '../../utils/admin-rules';

/**
 * Adds a rule at the bottom of the order.
 */
export const createAdminRule = async ({
  name,
  description,
  trigger,
  mode,
  stopOnMatch,
  definition,
  exemptOrganisationIds,
}: TCreateAdminRuleInput) => {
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
};
