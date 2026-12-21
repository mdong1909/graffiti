import { db } from '@graffiti/db/node';
import { adminRules } from '@graffiti/db/schema';
import { seedUser } from '@graffiti/db/seed/users';
import { AppError } from '@graffiti/lib/errors/app-error';
import { generateDatabaseId, nanoid } from '@graffiti/lib/universal/id';
import { asc, desc, inArray } from 'drizzle-orm';
import { callFate } from '../../../fixtures/fate';
import type { FateResult } from '../../../fixtures/fate';
import { expect, test } from '../../../fixtures/test';
import type { Page } from '../../../fixtures/test';

import { apiSignin } from '../../../fixtures/authentication';

// Rules are global. These are disabled, so they never run against events from other tests.
const seedDisabledRule = async () => {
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
      name: `Rule ${nanoid()}`,
      trigger: 'USER_NAME_CHANGED',
      mode: 'DISABLED',
      priority: (lastRule?.priority ?? -1) + 1,
      stopOnMatch: false,
      definition: {
        when: {
          type: 'group',
          match: 'all',
          children: [
            {
              type: 'condition',
              field: 'user.new_name',
              operator: 'contains',
              value: 'x',
            },
          ],
        },
        actions: [
          {
            type: 'log_only',
            params: {},
          },
        ],
      },
    })
    .returning();

  return rule;
};

const deleteRules = async (ruleIds: Array<string>) => {
  await db.delete(adminRules).where(inArray(adminRules.id, ruleIds));
};

// Every rule id, in the order the engine runs them.
const findAllRuleIds = async () => {
  const rules = await db.query.adminRules.findMany({
    orderBy: [asc(adminRules.priority), asc(adminRules.createdAt), asc(adminRules.id)],
    columns: {
      id: true,
    },
  });

  return rules.map(({ id }) => id);
};

const reorderRules = async (page: Page, ruleIds: Array<string>) =>
  await callFate(page, {
    kind: 'mutation',
    name: 'adminRule.reorder',
    input: {
      ruleIds,
    },
    select: ['id'],
  });

const expectInvalidRequest = (result: FateResult) => {
  expect(result.ok).toBe(false);

  if (!result.ok) {
    expect(AppError.parseFromJSON(result.error.issues?.appError)?.code).toEqual('INVALID_REQUEST');
  }
};

test('[ADMIN][FATE][REORDER_RULES]: rules are saved in the order given', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  const firstRule = await seedDisabledRule();
  const secondRule = await seedDisabledRule();

  try {
    await apiSignin({ page, email: adminUser.email, redirectPath: null });

    // Every rule has to be included, and other tests add and remove rules meanwhile, so retry
    // until the full list goes through.
    await expect(async () => {
      const otherRuleIds = (await findAllRuleIds()).filter((id) => id !== firstRule.id && id !== secondRule.id);

      // Move the two rules to the top, the second one first.
      const result = await reorderRules(page, [secondRule.id, firstRule.id, ...otherRuleIds]);

      expect(result.ok).toBe(true);
    }).toPass({ timeout: 15_000 });

    const ruleIds = await findAllRuleIds();

    expect(ruleIds.indexOf(secondRule.id)).toBeLessThan(ruleIds.indexOf(firstRule.id));
  } finally {
    await deleteRules([firstRule.id, secondRule.id]);
  }
});

test('[ADMIN][FATE][REORDER_RULES]: a list that is not exactly every rule once is rejected as an invalid request', async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  const firstRule = await seedDisabledRule();
  const secondRule = await seedDisabledRule();

  try {
    const ruleIds = await findAllRuleIds();

    const withoutFirstRule = ruleIds.filter((id) => id !== firstRule.id);

    // The same length as the full list, so only the ids are wrong.
    const withFirstRuleTwice = ruleIds.map((id) => (id === secondRule.id ? firstRule.id : id));
    const withUnknownRule = ruleIds.map((id) => (id === secondRule.id ? generateDatabaseId('admin_rule') : id));

    await apiSignin({ page, email: adminUser.email, redirectPath: null });

    expectInvalidRequest(await reorderRules(page, withoutFirstRule));
    expectInvalidRequest(await reorderRules(page, withFirstRuleTwice));
    expectInvalidRequest(await reorderRules(page, withUnknownRule));

    const ruleIdsAfter = await findAllRuleIds();

    expect(ruleIdsAfter.indexOf(firstRule.id)).toBeLessThan(ruleIdsAfter.indexOf(secondRule.id));
  } finally {
    await deleteRules([firstRule.id, secondRule.id]);
  }
});
