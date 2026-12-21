import { and, asc, count, desc, eq, gte, inArray } from 'drizzle-orm';
import { DateTime } from 'luxon';
import pMap from 'p-map';

import { db } from '@graffiti/db';
import { adminRuleMatches, adminRules, organisations } from '@graffiti/db/schema';
import type { AdminRule } from '@graffiti/db/types';

/**
 * Every rule in the order the engine runs them, with what the rules list shows beside each.
 */
export const getAdminRules = async () => {
  const rules = await db.query.adminRules.findMany({
    // Rules created at the same moment can share a priority, so ties go to the older rule.
    orderBy: [asc(adminRules.priority), asc(adminRules.createdAt), asc(adminRules.id)],
  });

  return await getAdminRuleListItems(rules);
};

/**
 * The rules with these ids, leaving out ids that match none.
 */
export const getAdminRulesByIds = async (ids: Array<string>) => {
  const rules = await db.query.adminRules.findMany({
    where: inArray(adminRules.id, ids),
  });

  return await getAdminRuleListItems(rules);
};

export type AdminRuleListItem = Awaited<ReturnType<typeof getAdminRuleListItems>>[number];

/**
 * Adds what the rules list and the rule page show alongside each rule: its matches in the last 7
 * days, its newest match, and the exempt organisations that still exist.
 */
export const getAdminRuleListItems = async (rules: Array<AdminRule>) => {
  const sevenDaysAgo = DateTime.now().minus({ days: 7 }).toJSDate();

  const exemptOrganisationIds = Array.from(new Set(rules.flatMap((rule) => rule.exemptOrganisationIds)));

  const [recentMatchCounts, lastMatches, exemptOrganisations] = await Promise.all([
    db
      .select({
        ruleId: adminRuleMatches.ruleId,
        total: count(),
      })
      .from(adminRuleMatches)
      .where(
        and(
          inArray(
            adminRuleMatches.ruleId,
            rules.map((rule) => rule.id),
          ),
          gte(adminRuleMatches.createdAt, sevenDaysAgo),
        ),
      )
      .groupBy(adminRuleMatches.ruleId),
    // Each rule's newest match is a single read from the (ruleId, createdAt) index. A grouped max
    // over the whole table would read every stored match on every load. Ten at a time, so a long
    // rule list can't tie up the connection pool.
    pMap(
      rules,
      async (rule) =>
        await db.query.adminRuleMatches.findFirst({
          where: eq(adminRuleMatches.ruleId, rule.id),
          orderBy: desc(adminRuleMatches.createdAt),
          columns: {
            createdAt: true,
          },
        }),
      {
        concurrency: 10,
      },
    ),
    db.query.organisations.findMany({
      where: inArray(organisations.id, exemptOrganisationIds),
      columns: {
        id: true,
        name: true,
        url: true,
      },
    }),
  ]);

  return rules.map((rule, index) => ({
    ...rule,
    matchCountLast7Days: recentMatchCounts.find((count) => count.ruleId === rule.id)?.total ?? 0,
    lastMatchedAt: lastMatches[index]?.createdAt ?? null,
    exemptOrganisations: exemptOrganisations.filter((organisation) =>
      rule.exemptOrganisationIds.includes(organisation.id),
    ),
  }));
};
