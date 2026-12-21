import { db } from '@graffiti/db/node';
import { adminRules, adminTags } from '@graffiti/db/schema';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { generateDatabaseId, nanoid } from '@graffiti/lib/universal/id';
import { count, desc, eq, inArray, or } from 'drizzle-orm';
import { getAppUrl } from '../../../fixtures/app-url';
import { callFate } from '../../../fixtures/fate';
import type { FateResult } from '../../../fixtures/fate';
import { readJson } from '../../../fixtures/json';
import { expect, test } from '../../../fixtures/test';
import type { APIRequestContext } from '../../../fixtures/test';

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../../../fixtures/authentication';

const ruleIdsToCleanup: Array<string> = [];

test.afterEach(async () => {
  await db.delete(adminRules).where(inArray(adminRules.id, ruleIdsToCleanup));

  ruleIdsToCleanup.length = 0;
});

test('[ADMIN][FATE][RULES]: signed out users are refused by every rule and tag root and mutation', async ({
  request,
}) => {
  const seeded = await seedRuleAndTag();

  await expectEveryOperationUnauthorized(request, seeded, 'Added by a signed out user');

  await expectNothingChanged(seeded);
});

test('[ADMIN][FATE][RULES]: non-admins are refused by every rule and tag root and mutation', async ({ page }) => {
  const seeded = await seedRuleAndTag();

  await apiSignin({ page, email: seeded.user.email, redirectPath: null });

  await expectEveryOperationUnauthorized(page.context().request, seeded, 'Added by a non-admin');

  await expectNothingChanged(seeded);
});

const expectEveryOperationUnauthorized = async (
  request: APIRequestContext,
  { user, organisation, rule, tag, createdRuleName }: Awaited<ReturnType<typeof seedRuleAndTag>>,
  description: string,
) => {
  const queries: Array<{ name: string; args?: Record<string, unknown>; select: Array<string> }> = [
    { name: 'adminRule', args: { id: rule.id }, select: ['name'] },
    { name: 'adminRules', select: ['rules.name'] },
    { name: 'adminRuleMatches', args: { ruleId: rule.id }, select: ['count'] },
    { name: 'adminSubjectTags', args: { type: 'user', userId: user.id }, select: ['tags.description'] },
    {
      name: 'adminSubjectTags',
      args: { type: 'organisation', organisationId: organisation.id },
      select: ['tags.description'],
    },
    { name: 'adminTags', args: {}, select: ['tags.description'] },
  ];

  for (const query of queries) {
    expectUnauthorized(await callFate(request, { kind: 'query', ...query }), query.name);
  }

  // fate also reads every type by id, outside the roots above.
  const byIds: Array<{ type: string; id: string; select: Array<string> }> = [
    { type: 'AdminRule', id: rule.id, select: ['name'] },
    { type: 'AdminRuleList', id: 'all', select: ['rules.name'] },
    { type: 'AdminRuleMatch', id: rule.id, select: ['ruleName'] },
    { type: 'AdminRuleMatchesPage', id: JSON.stringify({ ruleId: rule.id, page: 1, perPage: 20 }), select: ['count'] },
    { type: 'AdminTag', id: tag.id, select: ['description'] },
    { type: 'AdminSubjectTags', id: `user:${user.id}`, select: ['tags.description'] },
    { type: 'AdminTagsPage', id: JSON.stringify({ page: 1, perPage: 20 }), select: ['tags.description'] },
  ];

  for (const byId of byIds) {
    expectUnauthorized(await callFateById(request, byId), byId.type);
  }

  const mutations: Array<{ name: string; input: unknown }> = [
    {
      name: 'adminRule.create',
      input: {
        name: createdRuleName,
        description: null,
        trigger: rule.trigger,
        mode: 'DISABLED',
        stopOnMatch: true,
        definition: rule.definition,
        exemptOrganisationIds: [],
      },
    },
    { name: 'adminRule.update', input: { ruleId: rule.id, data: { name: createdRuleName } } },
    { name: 'adminRule.delete', input: { ruleId: rule.id } },
    { name: 'adminRule.reorder', input: { ruleIds: [rule.id] } },
    { name: 'adminTag.create', input: { userId: user.id, type: 'note', description } },
    { name: 'adminTag.create', input: { organisationId: organisation.id, type: 'note', description } },
    { name: 'adminTag.update', input: { tagId: tag.id, data: { description } } },
    { name: 'adminTag.delete', input: { tagId: tag.id } },
  ];

  for (const mutation of mutations) {
    expectUnauthorized(await callFate(request, { kind: 'mutation', ...mutation, select: ['id'] }), mutation.name);
  }
};

const expectUnauthorized = (result: FateResult, operation: string) => {
  expect(result.ok, operation).toBe(false);

  if (!result.ok) {
    expect(result.error.code, operation).toBe('UNAUTHORIZED');
  }
};

/**
 * A fate `byId` read, which `callFate` doesn't send: the reads the client makes for a record it already holds.
 */
const callFateById = async (
  request: APIRequestContext,
  { type, id, select }: { type: string; id: string; select: Array<string> },
): Promise<FateResult> => {
  const response = await request.post(`${getAppUrl()}/fate`, {
    headers: {
      ...WEBAPP_ORIGIN_HEADERS,
      'content-type': 'application/json',
    },
    data: JSON.stringify({
      version: 4,
      operations: [
        {
          id: '1',
          kind: 'byId',
          type,
          ids: [id],
          select,
        },
      ],
    }),
  });

  expect(response.ok(), type).toBe(true);

  const { results } = await readJson<{ results: Array<FateResult> }>(response);

  return results[0];
};

const seedRuleAndTag = async () => {
  const { user, organisation } = await seedUser();

  const lastRule = await db.query.adminRules.findFirst({
    orderBy: desc(adminRules.priority),
    columns: {
      priority: true,
    },
  });

  // Rules are global. This one is disabled, so it never runs against events from other tests.
  const [rule] = await db
    .insert(adminRules)
    .values({
      id: generateDatabaseId('admin_rule'),
      name: `Rule ${nanoid()}`,
      trigger: 'USER_NAME_CHANGED',
      mode: 'DISABLED',
      priority: (lastRule?.priority ?? -1) + 1,
      stopOnMatch: true,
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

  ruleIdsToCleanup.push(rule.id);

  const [tag] = await db
    .insert(adminTags)
    .values({
      id: generateDatabaseId('admin_tag'),
      type: 'flagged_for_review',
      description: 'Needs a look',
      userId: user.id,
    })
    .returning();

  return { user, organisation, rule, tag, createdRuleName: `Rule ${nanoid()}` };
};

type ExpectNothingChangedOptions = Awaited<ReturnType<typeof seedRuleAndTag>>;

const expectNothingChanged = async ({
  user,
  organisation,
  rule,
  tag,
  createdRuleName,
}: ExpectNothingChangedOptions) => {
  const unchangedRule = assertFound(
    await db.query.adminRules.findFirst({
      where: eq(adminRules.id, rule.id),
    }),
    'rule',
  );

  expect(unchangedRule.name).toEqual(rule.name);

  const [{ createdRuleCount }] = await db
    .select({ createdRuleCount: count() })
    .from(adminRules)
    .where(eq(adminRules.name, createdRuleName));

  expect(createdRuleCount).toEqual(0);

  const tags = await db.query.adminTags.findMany({
    where: or(eq(adminTags.userId, user.id), eq(adminTags.organisationId, organisation.id)),
    columns: {
      id: true,
      description: true,
    },
  });

  expect(tags).toEqual([
    {
      id: tag.id,
      description: tag.description,
    },
  ]);
};
