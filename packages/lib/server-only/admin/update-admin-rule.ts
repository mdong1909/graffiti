import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { AdminRuleMode } from '@graffiti/db/enums';
import { adminRules } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { TUpdateAdminRuleInput } from '../../types/admin/rules';
import { validateAdminRuleDefinition, validateAdminRuleExemptions } from '../../utils/admin-rules';

export const updateAdminRule = async ({ ruleId, data }: TUpdateAdminRuleInput) => {
  const rule = await db.query.adminRules.findFirst({
    where: eq(adminRules.id, ruleId),
  });

  if (!rule) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Rule not found' });
  }

  const trigger = data.trigger ?? rule.trigger;

  // Only re-check what this update touches. A rule that no longer validates can still be renamed or
  // switched off, but it has to be fixed before it can be switched to an active mode.
  const isChangingLogic = data.trigger !== undefined || data.definition !== undefined;
  const isActivating = data.mode !== undefined && data.mode !== AdminRuleMode.DISABLED;

  if (isChangingLogic || isActivating) {
    validateAdminRuleDefinition(trigger, data.definition ?? rule.definition);
  }

  if (data.trigger !== undefined || data.exemptOrganisationIds !== undefined) {
    validateAdminRuleExemptions(trigger, data.exemptOrganisationIds ?? rule.exemptOrganisationIds);
  }

  const [updatedRule] = await db
    .update(adminRules)
    .set({
      name: data.name,
      description: data.description,
      trigger: data.trigger,
      mode: data.mode,
      stopOnMatch: data.stopOnMatch,
      definition: data.definition,
      exemptOrganisationIds: data.exemptOrganisationIds,
    })
    .where(eq(adminRules.id, ruleId))
    .returning();

  return updatedRule;
};
